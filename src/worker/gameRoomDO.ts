import { DurableObject } from 'cloudflare:workers';
import { PLAYER_COLORS } from '../shared/data/boardIndonesia';
import { chooseBotIntent } from '../shared/engine/botAi';
import { applyIntent, createInitialGameState } from '../shared/engine/gameReducer';
import { ClientWsMessageSchema, CreateRoomBodySchema } from '../shared/protocol/schemas';
import type { GameState, LobbySeatConfig, PawnId } from '../shared/types/game';
import type { Env } from './index';

interface RoomSnapshot {
  roomCode: string;
  hostPlayerId: string;
  tokens: Record<string, string>; // sessionToken -> playerId
  seats: LobbySeatConfig[];
  gameState: GameState;
  lastActivityAt: number;
}

interface WsAttachment {
  playerId: string;
  sessionToken: string;
}

const IDLE_CLEANUP_MS = 2 * 60 * 60 * 1000; // 2 hours
const BOT_STEP_MS = 850;
const PAWN_POOL: PawnId[] = ['komodo', 'ondel', 'bakso', 'becak', 'garuda', 'orangutan'];

export class GameRoomDO extends DurableObject<Env> {
  private room: RoomSnapshot | null = null;
  private initializedSql = false;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
  }

  private ensureSqlTable() {
    if (this.initializedSql) return;
    this.ctx.storage.sql.exec(
      `CREATE TABLE IF NOT EXISTS room_kv (key TEXT PRIMARY KEY, value TEXT NOT NULL)`
    );
    this.initializedSql = true;
  }

  private loadRoom(): RoomSnapshot | null {
    if (this.room) return this.room;
    this.ensureSqlTable();
    const rows = this.ctx.storage.sql
      .exec<{ value: string }>(`SELECT value FROM room_kv WHERE key = 'snapshot'`)
      .toArray();
    if (rows.length === 0) return null;
    this.room = JSON.parse(rows[0].value) as RoomSnapshot;
    return this.room;
  }

  private saveRoom(snapshot: RoomSnapshot) {
    this.ensureSqlTable();
    snapshot.lastActivityAt = Date.now();
    this.room = snapshot;
    this.ctx.storage.sql.exec(
      `INSERT INTO room_kv (key, value) VALUES ('snapshot', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      JSON.stringify(snapshot)
    );
  }

  private broadcastState() {
    if (!this.room) return;
    const payload = JSON.stringify({
      type: 'STATE',
      state: this.room.gameState,
      hostPlayerId: this.room.hostPlayerId,
    });
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(payload);
      } catch {
        // closed socket ignored
      }
    }
  }

  private removePlayerTokens(room: RoomSnapshot, playerId: string) {
    for (const [token, pid] of Object.entries(room.tokens)) {
      if (pid === playerId) {
        delete room.tokens[token];
      }
    }
  }

  private closePlayerSockets(playerId: string, reason: string, notifyError?: string) {
    for (const sock of this.ctx.getWebSockets()) {
      const att = sock.deserializeAttachment() as WsAttachment | null;
      if (att?.playerId !== playerId) continue;
      if (notifyError) {
        try {
          sock.send(JSON.stringify({ type: 'ERROR', message: notifyError }));
        } catch {
          // ignore closed socket
        }
      }
      try {
        sock.close(1000, reason);
      } catch {
        // ignore already closed
      }
    }
  }

  private async cleanupRoom() {
    for (const sock of this.ctx.getWebSockets()) {
      try {
        sock.close(1000, 'Room closed');
      } catch {
        // ignore closed socket
      }
    }
    await this.ctx.storage.deleteAll();
    this.room = null;
  }

  private async handleLeaveRoom(room: RoomSnapshot, actorId: string, ws: WebSocket) {
    this.removePlayerTokens(room, actorId);

    if (room.gameState.phase === 'LOBBY') {
      room.seats = room.seats.filter((s) => s.id !== actorId);
      const remainingHumans = room.seats.filter((s) => !s.isBot);
      if (remainingHumans.length === 0) {
        await this.cleanupRoom();
        return;
      }
      if (room.hostPlayerId === actorId) {
        room.hostPlayerId = remainingHumans[0].id;
      }
      room.gameState = createInitialGameState(
        room.seats,
        room.gameState.settings,
        room.gameState.seed
      );
      this.saveRoom(room);
      this.broadcastState();
    } else if (room.gameState.phase !== 'GAME_OVER') {
      const seat = room.seats.find((s) => s.id === actorId);
      if (seat) {
        seat.connected = false;
        seat.isBot = true;
        seat.botDifficulty = 'pintar';
      }
      const player = room.gameState.players.find((p) => p.id === actorId);
      if (player) {
        const origName = player.name;
        player.connected = false;
        player.isBot = true;
        player.botDifficulty = 'pintar';
        if (!player.name.endsWith('(Bot)')) {
          player.name = `${player.name.slice(0, 10)} (Bot)`;
        }
        const nextLogId = (room.gameState.logs[room.gameState.logs.length - 1]?.id ?? 0) + 1;
        room.gameState.logs.push({
          id: nextLogId,
          round: room.gameState.round,
          message: `${origName} keluar dari room — digantikan oleh Bot.`,
          kind: 'alert',
          playerId: actorId,
        });
      }

      const remainingHumans = room.gameState.players.filter((p) => !p.isBot);
      if (remainingHumans.length === 0) {
        await this.cleanupRoom();
        return;
      }
      if (room.hostPlayerId === actorId) {
        room.hostPlayerId = remainingHumans[0].id;
      }
      this.saveRoom(room);
      this.broadcastState();
      await this.scheduleNextAlarm();
    }

    try {
      ws.close(1000, 'Left room');
    } catch {
      // ignore already closed
    }
  }

  private getRequiredActorId(state: GameState): string | null {
    if (state.phase === 'AUCTION' && state.auction) return state.auction.activeBidderId;
    if (state.phase === 'DEBT_RESOLUTION' && state.pendingDebt) return state.pendingDebt.debtorId;
    if (state.phase === 'TRADE_OFFER' && state.pendingTrade) return state.pendingTrade.toPlayerId;
    if (state.phase === 'PRE_ROLL' || state.phase === 'TILE_ACTION') {
      return state.players[state.currentPlayerIndex]?.id ?? null;
    }
    return null;
  }

  private async scheduleNextAlarm() {
    if (!this.room) return;
    const gs = this.room.gameState;
    if (gs.phase !== 'LOBBY' && gs.phase !== 'GAME_OVER') {
      const actorId = this.getRequiredActorId(gs);
      const actor = gs.players.find((p) => p.id === actorId);
      if (actor && actor.isBot) {
        await this.ctx.storage.setAlarm(Date.now() + BOT_STEP_MS);
        return;
      }
    }
    await this.ctx.storage.setAlarm(Date.now() + IDLE_CLEANUP_MS);
  }

  async alarm() {
    const room = this.loadRoom();
    if (!room) return;

    const gs = room.gameState;
    if (gs.phase !== 'LOBBY' && gs.phase !== 'GAME_OVER') {
      const actorId = this.getRequiredActorId(gs);
      const actor = gs.players.find((p) => p.id === actorId);
      if (actor && actor.isBot) {
        const intent = chooseBotIntent(gs, actor.id);
        if (intent) {
          const res = applyIntent(gs, actor.id, intent);
          if (!res.error) {
            room.gameState = res.state;
            this.saveRoom(room);
            this.broadcastState();
            await this.scheduleNextAlarm();
            return;
          }
        }
      }
    }

    // Idle room cleanup after 2 hours of inactivity
    if (Date.now() - room.lastActivityAt >= IDLE_CLEANUP_MS - 5000) {
      for (const ws of this.ctx.getWebSockets()) {
        ws.close(1000, 'Room expired due to inactivity');
      }
      await this.ctx.storage.deleteAll();
      this.room = null;
    } else {
      await this.scheduleNextAlarm();
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'POST' && url.pathname === '/init') {
      const raw = await request.json();
      const parsed = CreateRoomBodySchema.extend({ roomCode: CreateRoomBodySchema.shape.playerName }).safeParse(raw);
      if (!parsed.success) {
        return Response.json({ error: 'Invalid init payload' }, { status: 400 });
      }

      const { roomCode, playerName, pawn, fastMode } = parsed.data;
      const hostId = 'p1';
      const sessionToken = crypto.randomUUID();
      const hostSeat: LobbySeatConfig = {
        id: hostId,
        name: playerName,
        pawn,
        color: PLAYER_COLORS[0],
        isBot: false,
        botDifficulty: 'pintar',
        connected: false,
      };
      const seed = Math.floor(Math.random() * 2_000_000_000) + 1;
      const gameState = createInitialGameState(
        [hostSeat],
        { fastMode, maxRounds: 25, turnTimerSec: fastMode ? 30 : 0 },
        seed
      );

      const snapshot: RoomSnapshot = {
        roomCode,
        hostPlayerId: hostId,
        tokens: { [sessionToken]: hostId },
        seats: [hostSeat],
        gameState,
        lastActivityAt: Date.now(),
      };
      this.saveRoom(snapshot);
      await this.scheduleNextAlarm();

      return Response.json({ roomCode, playerId: hostId, sessionToken });
    }

    if (request.method === 'GET' && url.pathname === '/status') {
      const room = this.loadRoom();
      if (!room) {
        return Response.json({ exists: false }, { status: 404 });
      }
      return Response.json({
        exists: true,
        roomCode: room.roomCode,
        phase: room.gameState.phase,
        playerCount: room.gameState.players.length,
      });
    }

    if (request.headers.get('Upgrade') === 'websocket') {
      const room = this.loadRoom();
      if (!room) {
        return new Response('Room not found', { status: 404 });
      }
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server);
      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response('Not found', { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    const room = this.loadRoom();
    if (!room) {
      ws.send(JSON.stringify({ type: 'ERROR', message: 'Room sudah tidak aktif.' }));
      return;
    }
    if (typeof message !== 'string' || message.length > 8192) {
      ws.send(JSON.stringify({ type: 'ERROR', message: 'Pesan tidak valid.' }));
      return;
    }

    let json: unknown;
    try {
      json = JSON.parse(message);
    } catch {
      ws.send(JSON.stringify({ type: 'ERROR', message: 'Format JSON tidak valid.' }));
      return;
    }

    const parsed = ClientWsMessageSchema.safeParse(json);
    if (!parsed.success) {
      ws.send(JSON.stringify({ type: 'ERROR', message: 'Skema pesan ditolak.' }));
      return;
    }

    const msg = parsed.data;
    if (msg.type === 'PING') {
      ws.send(JSON.stringify({ type: 'PONG' }));
      return;
    }

    if (msg.type === 'JOIN_ROOM') {
      let playerId = msg.sessionToken ? room.tokens[msg.sessionToken] : undefined;
      let sessionToken = msg.sessionToken ?? crypto.randomUUID();

      if (!playerId) {
        if (room.gameState.phase !== 'LOBBY') {
          ws.send(JSON.stringify({ type: 'ERROR', message: 'Permainan sudah dimulai.' }));
          return;
        }
        if (room.seats.length >= 4) {
          ws.send(JSON.stringify({ type: 'ERROR', message: 'Room sudah penuh (maks 4 pemain).' }));
          return;
        }
        const idx = room.seats.length;
        playerId = `p${Date.now().toString(36).slice(-4)}${idx}`;
        const usedPawns = new Set(room.seats.map((s) => s.pawn));
        const safePawn = usedPawns.has(msg.pawn)
          ? PAWN_POOL.find((p) => !usedPawns.has(p)) ?? msg.pawn
          : msg.pawn;

        const seat: LobbySeatConfig = {
          id: playerId,
          name: msg.playerName,
          pawn: safePawn,
          color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
          isBot: false,
          botDifficulty: 'pintar',
          connected: true,
        };
        room.seats.push(seat);
        room.tokens[sessionToken] = playerId;
        room.gameState = createInitialGameState(
          room.seats,
          room.gameState.settings,
          room.gameState.seed
        );
      } else {
        const seat = room.seats.find((s) => s.id === playerId);
        const p = room.gameState.players.find((pl) => pl.id === playerId);
        if (!seat && !p) {
          ws.send(JSON.stringify({ type: 'ERROR', message: 'Sesi room sudah berakhir.' }));
          return;
        }
        if (seat) seat.connected = true;
        if (p) p.connected = true;
      }

      const attachment: WsAttachment = { playerId, sessionToken };
      ws.serializeAttachment(attachment);
      ws.send(JSON.stringify({ type: 'SESSION', playerId, sessionToken }));
      this.saveRoom(room);
      this.broadcastState();
      await this.scheduleNextAlarm();
      return;
    }

    const att = ws.deserializeAttachment() as WsAttachment | null;
    if (!att || room.tokens[att.sessionToken] !== att.playerId) {
      ws.send(JSON.stringify({ type: 'ERROR', message: 'Sesi tidak terautentikasi.' }));
      return;
    }

    const actorId = att.playerId;

    if (msg.type === 'LEAVE_ROOM') {
      await this.handleLeaveRoom(room, actorId, ws);
      return;
    }

    if (msg.type === 'ADD_BOT') {
      if (actorId !== room.hostPlayerId || room.gameState.phase !== 'LOBBY' || room.seats.length >= 4) {
        return;
      }
      const idx = room.seats.length;
      const usedPawns = new Set(room.seats.map((s) => s.pawn));
      const pawn = PAWN_POOL.find((p) => !usedPawns.has(p)) ?? PAWN_POOL[idx % PAWN_POOL.length];
      room.seats.push({
        id: `bot_${Date.now().toString(36).slice(-4)}${idx}`,
        name: `Bot ${idx + 1}`,
        pawn,
        color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
        isBot: true,
        botDifficulty: msg.difficulty,
        connected: true,
      });
      room.gameState = createInitialGameState(room.seats, room.gameState.settings, room.gameState.seed);
      this.saveRoom(room);
      this.broadcastState();
      return;
    }

    if (msg.type === 'REMOVE_SEAT') {
      if (actorId !== room.hostPlayerId || room.gameState.phase !== 'LOBBY') return;
      if (msg.playerId === room.hostPlayerId) return;
      const target = room.seats.find((s) => s.id === msg.playerId);
      if (!target) return;
      room.seats = room.seats.filter((s) => s.id !== msg.playerId);
      if (!target.isBot) {
        this.removePlayerTokens(room, msg.playerId);
        this.closePlayerSockets(msg.playerId, 'Removed by host', 'Kamu dikeluarkan dari room oleh Host.');
      }
      room.gameState = createInitialGameState(room.seats, room.gameState.settings, room.gameState.seed);
      this.saveRoom(room);
      this.broadcastState();
      return;
    }

    if (msg.type === 'UPDATE_SETTINGS') {
      if (actorId !== room.hostPlayerId || room.gameState.phase !== 'LOBBY') return;
      room.gameState = createInitialGameState(room.seats, msg.settings, room.gameState.seed);
      this.saveRoom(room);
      this.broadcastState();
      return;
    }

    if (msg.type === 'UPDATE_PAWN') {
      if (room.gameState.phase !== 'LOBBY') return;
      const seat = room.seats.find((s) => s.id === actorId);
      if (seat) {
        seat.pawn = msg.pawn;
        room.gameState = createInitialGameState(room.seats, room.gameState.settings, room.gameState.seed);
        this.saveRoom(room);
        this.broadcastState();
      }
      return;
    }

    if (msg.type === 'INTENT') {
      if (msg.intent.type === 'START_GAME' && actorId !== room.hostPlayerId) {
        ws.send(JSON.stringify({ type: 'ERROR', message: 'Hanya Host yang bisa memulai.' }));
        return;
      }
      const res = applyIntent(room.gameState, actorId, msg.intent);
      if (res.error) {
        ws.send(JSON.stringify({ type: 'ERROR', message: res.error }));
        return;
      }
      room.gameState = res.state;
      this.saveRoom(room);
      this.broadcastState();
      await this.scheduleNextAlarm();
    }
  }

  async webSocketClose(ws: WebSocket) {
    const room = this.loadRoom();
    if (!room) return;
    const att = ws.deserializeAttachment() as WsAttachment | null;
    if (!att) return;

    // Skip marking offline if this player already has another active socket (fast reconnect)
    const hasOtherSocket = this.ctx.getWebSockets().some((sock) => {
      if (sock === ws) return false;
      const other = sock.deserializeAttachment() as WsAttachment | null;
      return other?.playerId === att.playerId;
    });
    if (hasOtherSocket) return;

    const seat = room.seats.find((s) => s.id === att.playerId);
    const p = room.gameState.players.find((pl) => pl.id === att.playerId);
    if (!seat && !p) return;

    if (seat) seat.connected = false;
    if (p) p.connected = false;
    this.saveRoom(room);
    this.broadcastState();
  }

  async webSocketError(ws: WebSocket) {
    await this.webSocketClose(ws);
  }
}
