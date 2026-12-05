import { describe, expect, it, vi } from 'vitest';

vi.mock('cloudflare:workers', () => ({
  DurableObject: class {
    ctx: unknown;
    env: unknown;
    constructor(ctx: unknown, env: unknown) {
      this.ctx = ctx;
      this.env = env;
    }
  },
}));

import { GameRoomDO } from '../src/worker/gameRoomDO';
import type { Env } from '../src/worker/index';

interface MockSocket {
  messages: unknown[];
  closed: boolean;
  closeReason?: string;
  attachment: unknown;
  send: (data: string) => void;
  close: (_code?: number, reason?: string) => void;
  serializeAttachment: (att: unknown) => void;
  deserializeAttachment: () => unknown;
}

function createMockSocket(): MockSocket {
  const sock: MockSocket = {
    messages: [],
    closed: false,
    attachment: null,
    send(data: string) {
      sock.messages.push(JSON.parse(data));
    },
    close(_code?: number, reason?: string) {
      sock.closed = true;
      sock.closeReason = reason;
    },
    serializeAttachment(att: unknown) {
      sock.attachment = att;
    },
    deserializeAttachment() {
      return sock.attachment;
    },
  };
  return sock;
}

function createRoomDO() {
  const kv = new Map<string, string>();
  const sockets: MockSocket[] = [];
  const ctx = {
    storage: {
      sql: {
        exec(query: string, value?: string) {
          if (query.startsWith('SELECT')) {
            const v = kv.get('snapshot');
            return { toArray: () => (v ? [{ value: v }] : []) };
          }
          if (query.startsWith('INSERT') && value !== undefined) {
            kv.set('snapshot', value);
          }
          return { toArray: () => [] };
        },
      },
      setAlarm: async () => {},
      deleteAll: async () => {
        kv.clear();
      },
    },
    getWebSockets: () => sockets.filter((s) => !s.closed) as unknown as WebSocket[],
  } as unknown as DurableObjectState;

  const room = new GameRoomDO(ctx, {} as Env);
  return { room, sockets };
}

describe('GameRoomDO online multiplayer & leave room flows', () => {
  it('removes guest immediately on LEAVE_ROOM in lobby and transfers host if host leaves', async () => {
    const { room, sockets } = createRoomDO();
    const initRes = await room.fetch(
      new Request('https://room.internal/init', {
        method: 'POST',
        body: JSON.stringify({
          roomCode: 'TEST01',
          playerName: 'HostSatu',
          pawn: 'komodo',
          fastMode: false,
        }),
      })
    );
    const hostInit = (await initRes.json()) as { playerId: string; sessionToken: string };

    const hostWs = createMockSocket();
    const guestWs = createMockSocket();
    sockets.push(hostWs, guestWs);

    await room.webSocketMessage(
      hostWs as unknown as WebSocket,
      JSON.stringify({
        type: 'JOIN_ROOM',
        playerName: 'HostSatu',
        pawn: 'komodo',
        sessionToken: hostInit.sessionToken,
      })
    );
    await room.webSocketMessage(
      guestWs as unknown as WebSocket,
      JSON.stringify({
        type: 'JOIN_ROOM',
        playerName: 'TamuDua',
        pawn: 'ondel',
        sessionToken: 'guest-token-1',
      })
    );

    const guestSession = guestWs.messages.find(
      (m) => (m as { type?: string }).type === 'SESSION'
    ) as { playerId: string };
    expect(guestSession.playerId).not.toBe('p1');

    // Guest leaves lobby -> immediately removed
    await room.webSocketMessage(
      guestWs as unknown as WebSocket,
      JSON.stringify({ type: 'LEAVE_ROOM' })
    );
    expect(guestWs.closed).toBe(true);

    const latestForHost = [...hostWs.messages]
      .reverse()
      .find((m) => (m as { type?: string }).type === 'STATE') as {
      state: { players: Array<{ id: string }> };
      hostPlayerId: string;
    };
    expect(latestForHost.state.players.map((p) => p.id)).toEqual(['p1']);

    // Guest 2 joins, then Host leaves -> Guest 2 becomes host
    const guest2Ws = createMockSocket();
    sockets.push(guest2Ws);
    await room.webSocketMessage(
      guest2Ws as unknown as WebSocket,
      JSON.stringify({
        type: 'JOIN_ROOM',
        playerName: 'TamuTiga',
        pawn: 'bakso',
        sessionToken: 'guest-token-2',
      })
    );
    await room.webSocketMessage(
      hostWs as unknown as WebSocket,
      JSON.stringify({ type: 'LEAVE_ROOM' })
    );

    const latestForGuest2 = [...guest2Ws.messages]
      .reverse()
      .find((m) => (m as { type?: string }).type === 'STATE') as {
      state: { players: Array<{ id: string; name: string }> };
      hostPlayerId: string;
    };
    expect(latestForGuest2.state.players).toHaveLength(1);
    expect(latestForGuest2.hostPlayerId).toBe(latestForGuest2.state.players[0].id);
  });

  it('converts leaving player to bot mid-game so remaining player is never deadlocked', async () => {
    const { room, sockets } = createRoomDO();
    const initRes = await room.fetch(
      new Request('https://room.internal/init', {
        method: 'POST',
        body: JSON.stringify({
          roomCode: 'TEST02',
          playerName: 'HostSatu',
          pawn: 'komodo',
          fastMode: false,
        }),
      })
    );
    const hostInit = (await initRes.json()) as { playerId: string; sessionToken: string };

    const hostWs = createMockSocket();
    const guestWs = createMockSocket();
    sockets.push(hostWs, guestWs);

    await room.webSocketMessage(
      hostWs as unknown as WebSocket,
      JSON.stringify({
        type: 'JOIN_ROOM',
        playerName: 'HostSatu',
        pawn: 'komodo',
        sessionToken: hostInit.sessionToken,
      })
    );
    await room.webSocketMessage(
      guestWs as unknown as WebSocket,
      JSON.stringify({
        type: 'JOIN_ROOM',
        playerName: 'TamuDua',
        pawn: 'ondel',
        sessionToken: 'guest-token-mid',
      })
    );
    await room.webSocketMessage(
      hostWs as unknown as WebSocket,
      JSON.stringify({ type: 'INTENT', intent: { type: 'START_GAME' } })
    );

    await room.webSocketMessage(
      guestWs as unknown as WebSocket,
      JSON.stringify({ type: 'LEAVE_ROOM' })
    );

    const latest = [...hostWs.messages]
      .reverse()
      .find((m) => (m as { type?: string }).type === 'STATE') as {
      state: { players: Array<{ id: string; isBot: boolean; connected: boolean }> };
    };
    const guest = latest.state.players.find((p) => p.id !== 'p1');
    expect(guest?.isBot).toBe(true);
    expect(guest?.connected).toBe(false);
  });
});
