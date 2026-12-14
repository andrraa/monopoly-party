import { create } from 'zustand';
import { GO_SALARY, PLAYER_COLORS, getTile } from '@shared/data/boardIndonesia';
import { chooseBotIntent } from '@shared/engine/botAi';
import { applyIntent, createInitialGameState } from '@shared/engine/gameReducer';
import type {
  BotDifficulty,
  GameSettings,
  GameState,
  LobbySeatConfig,
  PawnId,
  PlayerIntent,
  PlayerState,
} from '@shared/types/game';
import type { CameraPreset } from '../scene/GameCanvas';
import { audioManager } from './audioManager';
import {
  OnlineRoomClient,
  apiUrl,
  loadSavedPlayerName,
  loadSavedPlayerPawn,
  loadSavedSession,
  savePlayerName,
  savePlayerPawn,
  saveSession,
} from './netClient';
import { parseRoomCodeFromUrl, syncRoomUrl } from '../utils/roomUrl';

export type PlayMode = 'solo' | 'pass_and_play' | 'online';
export type ActiveDrawer = 'none' | 'properties' | 'trade' | 'log' | 'settings';

export interface TakeoverNotice {
  id: number;
  tileIndex: number;
  tileName: string;
  fromName: string;
  toName: string;
  toColor: string;
  amount: number;
  houses: number;
  kind: 'takeover' | 'transfer';
}

interface GameStoreState {
  screen: 'lobby' | 'game';
  mode: PlayMode;
  gameState: GameState;
  localPlayerId: string | null;
  hostPlayerId: string | null;
  roomCode: string | null;
  inviteRoomCode: string | null;
  netStatus: 'disconnected' | 'connecting' | 'connected';
  errorBanner: string | null;
  cameraPreset: CameraPreset;
  cameraResetSeq: number;
  lowQuality: boolean;
  soundMuted: boolean;
  inspectedTile: number | null;
  activeDrawer: ActiveDrawer;
  rollSeq: number;
  lastRollPower: number;
  diceAnimating: boolean;
  pawnAnimating: boolean;
  awaitingPawnMove: boolean;
  displayCash: Record<string, number>;
  goBonusNotice: { id: number; playerName: string } | null;
  takeoverNotice: TakeoverNotice | null;

  setCameraPreset: (preset: CameraPreset) => void;
  resetCamera: () => void;
  toggleLowQuality: () => void;
  toggleSoundMuted: () => void;
  setInspectedTile: (tileIndex: number | null) => void;
  setActiveDrawer: (drawer: ActiveDrawer) => void;
  setDiceAnimating: (animating: boolean) => void;
  setPawnAnimating: (animating: boolean) => void;
  handlePawnPassedGo: (playerId: string) => void;
  clearError: () => void;
  clearTakeoverNotice: () => void;
  clearInviteRoomCode: () => void;

  startLocalGame: (
    mode: 'solo' | 'pass_and_play',
    seats: LobbySeatConfig[],
    settings: GameSettings
  ) => void;
  createOnlineRoom: (playerName: string, pawn: PawnId, fastMode: boolean) => Promise<void>;
  joinOnlineRoom: (roomCode: string, playerName: string, pawn: PawnId) => Promise<void>;
  tryRestoreOnlineSession: () => Promise<void>;
  addOnlineBot: (difficulty: BotDifficulty) => void;
  removeOnlineSeat: (playerId: string) => void;
  updateOnlineSettings: (settings: GameSettings) => void;
  updateOnlinePawn: (pawn: PawnId) => void;
  leaveToLobby: () => void;

  dispatchIntent: (intent: PlayerIntent, actorIdOverride?: string, rollPower?: number) => void;
}

const DEFAULT_SEATS: LobbySeatConfig[] = [
  { id: 'p1', name: 'Rani', pawn: 'ondel', color: PLAYER_COLORS[0], isBot: false, botDifficulty: 'pintar', connected: true },
  { id: 'p2', name: 'Bimo', pawn: 'bakso', color: PLAYER_COLORS[1], isBot: true, botDifficulty: 'pintar', connected: true },
  { id: 'p3', name: 'Sari', pawn: 'garuda', color: PLAYER_COLORS[2], isBot: true, botDifficulty: 'santai', connected: true },
  { id: 'p4', name: 'Dimas', pawn: 'komodo', color: PLAYER_COLORS[3], isBot: true, botDifficulty: 'pintar', connected: true },
];

let botTimer: number | null = null;
let netClient: OnlineRoomClient | null = null;
let goBonusTimer: number | null = null;
let takeoverTimer: number | null = null;
let awaitingMoveFallbackTimer: number | null = null;

function detectOwnershipTransfer(prev: GameState, next: GameState): TakeoverNotice | null {
  if (prev.phase === 'LOBBY' || next.phase === 'LOBBY') return null;
  const playersById = new Map(next.players.map((p) => [p.id, p]));
  for (const [idxStr, nextProp] of Object.entries(next.properties)) {
    const idx = Number(idxStr);
    const prevProp = prev.properties[idx];
    if (
      prevProp?.ownerId &&
      nextProp?.ownerId &&
      prevProp.ownerId !== nextProp.ownerId
    ) {
      const fromPlayer = playersById.get(prevProp.ownerId) ?? prev.players.find((p) => p.id === prevProp.ownerId);
      const toPlayer = playersById.get(nextProp.ownerId);
      if (!fromPlayer || !toPlayer) continue;
      const isTakeover =
        Boolean(next.lastPayment?.reason.startsWith('Ambil Alih')) &&
        next.lastPayment?.tileIndex === idx;
      const amount = isTakeover ? next.lastPayment?.amount ?? 0 : 0;
      return {
        id: Date.now() + idx,
        tileIndex: idx,
        tileName: getTile(idx).name,
        fromName: fromPlayer.name,
        toName: toPlayer.name,
        toColor: toPlayer.color,
        amount,
        houses: nextProp.houses,
        kind: isTakeover ? 'takeover' : 'transfer',
      };
    }
  }
  return null;
}

function snapshotCash(players: PlayerState[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const p of players) {
    map[p.id] = p.cash;
  }
  return map;
}

function clearBotTimer() {
  if (botTimer !== null) {
    clearTimeout(botTimer);
    botTimer = null;
  }
}

function playIntentAudio(prev: GameState, next: GameState, intent: PlayerIntent) {
  if (intent.type === 'ROLL_DICE') audioManager.play('dice');
  else if (intent.type === 'BUY_PROPERTY' || intent.type === 'TAKEOVER_PROPERTY') audioManager.play('buy');
  else if (intent.type === 'BUILD_HOUSE') audioManager.play('build');
  else if (intent.type === 'PLACE_BID') audioManager.play('gavel');
  else if (intent.type === 'PAY_JAIL_FINE' || intent.type === 'PAY_DEBT') audioManager.play('coinPay');
  else if (intent.type === 'END_TURN' && next.currentPlayerIndex !== prev.currentPlayerIndex) {
    audioManager.play('turn');
  }
  if (next.lastCard && next.lastCard.id !== prev.lastCard?.id) {
    audioManager.play('card');
  }
  if (next.phase === 'GAME_OVER' && prev.phase !== 'GAME_OVER') {
    audioManager.play('win');
  }
}

function getRequiredActorId(state: GameState): string | null {
  if (state.phase === 'AUCTION' && state.auction) return state.auction.activeBidderId;
  if (state.phase === 'DEBT_RESOLUTION' && state.pendingDebt) return state.pendingDebt.debtorId;
  if (state.phase === 'TRADE_OFFER' && state.pendingTrade) return state.pendingTrade.toPlayerId;
  if (state.phase === 'PRE_ROLL' || state.phase === 'TILE_ACTION') {
    return state.players[state.currentPlayerIndex]?.id ?? null;
  }
  return null;
}

export const useGameStore = create<GameStoreState>((set, get) => {
  function scheduleLocalBotStep() {
    clearBotTimer();
    const { mode, gameState, screen, diceAnimating, pawnAnimating } = get();
    if (screen !== 'game' || mode === 'online' || diceAnimating || pawnAnimating) return;
    if (gameState.phase === 'LOBBY' || gameState.phase === 'GAME_OVER') return;

    const actorId = getRequiredActorId(gameState);
    if (!actorId) return;
    const actor = gameState.players.find((p) => p.id === actorId);
    if (!actor || !actor.isBot) return;

    const delay = gameState.phase === 'AUCTION' ? 520 : 750;
    botTimer = window.setTimeout(() => {
      const latest = get();
      if (
        latest.mode === 'online' ||
        latest.screen !== 'game' ||
        latest.diceAnimating ||
        latest.pawnAnimating
      ) {
        return;
      }
      const intent = chooseBotIntent(latest.gameState, actor.id);
      if (intent) {
        latest.dispatchIntent(intent, actor.id);
      }
    }, delay);
  }

  function ensureNetClient(): OnlineRoomClient {
    if (!netClient) {
      netClient = new OnlineRoomClient({
        onSession: (session) => {
          set({ localPlayerId: session.playerId });
        },
        onState: (nextState, hostPlayerId) => {
          const prev = get().gameState;
          const prevLastLogId = prev.logs[prev.logs.length - 1]?.id ?? 0;
          const rolledNow =
            prevLastLogId > 0 &&
            Boolean(nextState.lastDice) &&
            nextState.logs.some(
              (l) => l.id > prevLastLogId && l.message.includes('melempar dadu')
            );
          if (rolledNow) {
            audioManager.play('dice');
          }
          if (nextState.phase === 'GAME_OVER' && prev.phase !== 'GAME_OVER') {
            audioManager.play('win');
          }
          const isTerminalOrLobby = nextState.phase === 'LOBBY' || nextState.phase === 'GAME_OVER';
          const hasNewMoveTrace =
            Boolean(nextState.lastMoveTrace?.steps.length) &&
            nextState.lastMoveTrace?.id !== prev.lastMoveTrace?.id;
          const transfer = detectOwnershipTransfer(prev, nextState);
          if (transfer) {
            if (takeoverTimer !== null) clearTimeout(takeoverTimer);
            takeoverTimer = window.setTimeout(() => {
              set((s) => (s.takeoverNotice?.id === transfer.id ? { takeoverNotice: null } : s));
            }, 6000);
          }
          set((s) => {
            const keepFrozenCash =
              !isTerminalOrLobby && (rolledNow || s.diceAnimating || s.pawnAnimating || s.awaitingPawnMove);
            return {
              gameState: nextState,
              hostPlayerId,
              screen: nextState.phase === 'LOBBY' ? 'lobby' : 'game',
              rollSeq: rolledNow ? s.rollSeq + 1 : s.rollSeq,
              diceAnimating: isTerminalOrLobby ? false : rolledNow ? true : s.diceAnimating,
              pawnAnimating: isTerminalOrLobby ? false : s.pawnAnimating,
              awaitingPawnMove: isTerminalOrLobby
                ? false
                : rolledNow && hasNewMoveTrace
                ? true
                : s.awaitingPawnMove,
              displayCash: keepFrozenCash
                ? Object.keys(s.displayCash).length > 0
                  ? s.displayCash
                  : snapshotCash(prev.players)
                : snapshotCash(nextState.players),
              takeoverNotice: isTerminalOrLobby ? null : transfer ?? s.takeoverNotice,
            };
          });
        },
        onError: (message) => set({ errorBanner: message }),
        onStatus: (netStatus) => set({ netStatus }),
      });
    }
    return netClient;
  }

  return {
    screen: 'lobby',
    mode: 'solo',
    gameState: createInitialGameState(DEFAULT_SEATS, { fastMode: false, maxRounds: 25, turnTimerSec: 30 }),
    localPlayerId: 'p1',
    hostPlayerId: 'p1',
    roomCode: null,
    inviteRoomCode: parseRoomCodeFromUrl(),
    netStatus: 'disconnected',
    errorBanner: null,
    cameraPreset: 'diorama',
    cameraResetSeq: 0,
    lowQuality: false,
    soundMuted: false,
    inspectedTile: null,
    activeDrawer: 'none',
    rollSeq: 0,
    lastRollPower: 0.65,
    diceAnimating: false,
    pawnAnimating: false,
    awaitingPawnMove: false,
    displayCash: {},
    goBonusNotice: null,
    takeoverNotice: null,

    setCameraPreset: (cameraPreset) => set({ cameraPreset }),
    resetCamera: () => set((s) => ({ cameraPreset: 'diorama', cameraResetSeq: s.cameraResetSeq + 1 })),
    toggleLowQuality: () => set((s) => ({ lowQuality: !s.lowQuality })),
    toggleSoundMuted: () =>
      set((s) => {
        const next = !s.soundMuted;
        audioManager.setMuted(next);
        return { soundMuted: next };
      }),
    setInspectedTile: (inspectedTile) => set({ inspectedTile }),
    setActiveDrawer: (activeDrawer) => set({ activeDrawer }),
    setDiceAnimating: (diceAnimating) => {
      if (awaitingMoveFallbackTimer !== null) {
        clearTimeout(awaitingMoveFallbackTimer);
        awaitingMoveFallbackTimer = null;
      }
      set((s) => {
        const shouldSyncCashNow = !diceAnimating && !s.pawnAnimating && !s.awaitingPawnMove;
        return {
          diceAnimating,
          displayCash: shouldSyncCashNow ? snapshotCash(s.gameState.players) : s.displayCash,
        };
      });
      if (!diceAnimating) {
        if (get().awaitingPawnMove) {
          awaitingMoveFallbackTimer = window.setTimeout(() => {
            const latest = get();
            if (latest.awaitingPawnMove && !latest.pawnAnimating) {
              set({ awaitingPawnMove: false, displayCash: snapshotCash(latest.gameState.players) });
              scheduleLocalBotStep();
            }
          }, 300);
        } else {
          scheduleLocalBotStep();
        }
      }
    },
    setPawnAnimating: (pawnAnimating) => {
      if (pawnAnimating && awaitingMoveFallbackTimer !== null) {
        clearTimeout(awaitingMoveFallbackTimer);
        awaitingMoveFallbackTimer = null;
      }
      set((s) => ({
        pawnAnimating,
        awaitingPawnMove: false,
        displayCash: !pawnAnimating && !s.diceAnimating ? snapshotCash(s.gameState.players) : s.displayCash,
      }));
      if (!pawnAnimating) scheduleLocalBotStep();
    },
    handlePawnPassedGo: (playerId) => {
      const player = get().gameState.players.find((p) => p.id === playerId);
      if (!player) return;
      audioManager.play('buy');
      if (goBonusTimer !== null) clearTimeout(goBonusTimer);
      const id = Date.now();
      set((s) => ({
        displayCash: {
          ...s.displayCash,
          [playerId]: (s.displayCash[playerId] ?? Math.max(0, player.cash - GO_SALARY)) + GO_SALARY,
        },
        goBonusNotice: { id, playerName: player.name },
      }));
      goBonusTimer = window.setTimeout(() => {
        set((s) => (s.goBonusNotice?.id === id ? { goBonusNotice: null } : s));
      }, 2600);
    },
    clearError: () => set({ errorBanner: null }),
    clearTakeoverNotice: () => set({ takeoverNotice: null }),
    clearInviteRoomCode: () => {
      syncRoomUrl(null);
      set({ inviteRoomCode: null, errorBanner: null });
    },

    startLocalGame: (mode, seats, settings) => {
      clearBotTimer();
      netClient?.disconnect();
      audioManager.unlock();
      const seed = Math.floor(Math.random() * 2_000_000_000) + 1;
      const initial = createInitialGameState(seats, settings, seed);
      const started = applyIntent(initial, seats[0].id, { type: 'START_GAME' }).state;
      set({
        screen: 'game',
        mode,
        gameState: started,
        localPlayerId: seats[0].id,
        hostPlayerId: seats[0].id,
        roomCode: null,
        activeDrawer: 'none',
        inspectedTile: null,
        errorBanner: null,
        rollSeq: 0,
        lastRollPower: 0.65,
        diceAnimating: false,
        pawnAnimating: false,
        awaitingPawnMove: false,
        displayCash: snapshotCash(started.players),
        goBonusNotice: null,
        takeoverNotice: null,
      });
      scheduleLocalBotStep();
    },

    createOnlineRoom: async (playerName, pawn, fastMode) => {
      audioManager.unlock();
      savePlayerName(playerName);
      savePlayerPawn(pawn);
      set({ errorBanner: null });
      const res = await fetch(apiUrl('/api/rooms'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerName, pawn, fastMode }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        set({ errorBanner: err.error || 'Gagal membuat room online.' });
        return;
      }
      const data = (await res.json()) as {
        roomCode: string;
        playerId: string;
        sessionToken: string;
      };
      syncRoomUrl(data.roomCode);
      set({
        mode: 'online',
        roomCode: data.roomCode,
        inviteRoomCode: null,
        localPlayerId: data.playerId,
        hostPlayerId: data.playerId,
      });
      ensureNetClient().connect(data, playerName, pawn);
    },

    joinOnlineRoom: async (rawCode, playerName, pawn) => {
      audioManager.unlock();
      savePlayerName(playerName);
      savePlayerPawn(pawn);
      const roomCode = rawCode.trim().toUpperCase();
      set({ errorBanner: null });
      const check = await fetch(apiUrl(`/api/rooms/${roomCode}`));
      if (!check.ok) {
        set({ errorBanner: 'Room tidak ditemukan atau sudah berakhir.' });
        return;
      }
      const token = crypto.randomUUID();
      const session = { roomCode, playerId: '', sessionToken: token };
      syncRoomUrl(roomCode);
      set({ mode: 'online', roomCode, inviteRoomCode: null, localPlayerId: null, hostPlayerId: null });
      ensureNetClient().connect(session, playerName, pawn);
    },

    tryRestoreOnlineSession: async () => {
      const urlCode = parseRoomCodeFromUrl();
      const saved = loadSavedSession();
      if (!saved) {
        if (urlCode) set({ inviteRoomCode: urlCode });
        return;
      }
      // If user opened a different room invite URL, show invite flow instead of restoring an old room
      if (urlCode && saved.roomCode !== urlCode) {
        set({ inviteRoomCode: urlCode });
        return;
      }
      const check = await fetch(apiUrl(`/api/rooms/${saved.roomCode}`)).catch(() => null);
      if (!check || !check.ok) {
        saveSession(null);
        if (urlCode) set({ inviteRoomCode: urlCode });
        return;
      }
      syncRoomUrl(saved.roomCode);
      set({
        mode: 'online',
        roomCode: saved.roomCode,
        inviteRoomCode: null,
        localPlayerId: saved.playerId || null,
      });
      ensureNetClient().connect(saved, loadSavedPlayerName(), loadSavedPlayerPawn());
    },

    addOnlineBot: (difficulty) => {
      netClient?.send({ type: 'ADD_BOT', difficulty });
    },
    removeOnlineSeat: (playerId) => {
      netClient?.send({ type: 'REMOVE_SEAT', playerId });
    },
    updateOnlineSettings: (settings) => {
      netClient?.send({ type: 'UPDATE_SETTINGS', settings });
    },
    updateOnlinePawn: (pawn) => {
      netClient?.send({ type: 'UPDATE_PAWN', pawn });
    },

    leaveToLobby: () => {
      clearBotTimer();
      netClient?.leaveAndDisconnect();
      syncRoomUrl(null);
      set({
        screen: 'lobby',
        mode: 'solo',
        gameState: createInitialGameState(DEFAULT_SEATS, {
          fastMode: false,
          maxRounds: 25,
          turnTimerSec: 30,
        }),
        localPlayerId: 'p1',
        hostPlayerId: 'p1',
        roomCode: null,
        inviteRoomCode: null,
        netStatus: 'disconnected',
        errorBanner: null,
        activeDrawer: 'none',
        inspectedTile: null,
        rollSeq: 0,
        lastRollPower: 0.65,
        diceAnimating: false,
        pawnAnimating: false,
        awaitingPawnMove: false,
        displayCash: {},
        goBonusNotice: null,
        takeoverNotice: null,
      });
    },

    dispatchIntent: (intent, actorIdOverride, rollPower) => {
      const { mode, gameState, localPlayerId } = get();
      audioManager.unlock();

      if (mode === 'online') {
        if (intent.type === 'ROLL_DICE') {
          const power = Math.max(0.15, Math.min(1, rollPower ?? 0.65));
          set({ lastRollPower: power });
        }
        netClient?.send({ type: 'INTENT', intent });
        return;
      }

      // In local modes, any non-bot human seat required by the current phase can act
      const requiredId = getRequiredActorId(gameState);
      const requiredPlayer = requiredId
        ? gameState.players.find((p) => p.id === requiredId)
        : undefined;
      const actorId =
        actorIdOverride ??
        (requiredPlayer && !requiredPlayer.isBot ? requiredPlayer.id : localPlayerId);

      if (!actorId) return;

      const res = applyIntent(gameState, actorId, intent);
      if (res.error) {
        set({ errorBanner: res.error });
        return;
      }

      playIntentAudio(gameState, res.state, intent);
      const transfer = detectOwnershipTransfer(gameState, res.state);
      if (transfer) {
        if (takeoverTimer !== null) clearTimeout(takeoverTimer);
        takeoverTimer = window.setTimeout(() => {
          set((s) => (s.takeoverNotice?.id === transfer.id ? { takeoverNotice: null } : s));
        }, 6000);
      }
      if (intent.type === 'ROLL_DICE') {
        const power = Math.max(
          0.15,
          Math.min(1, rollPower ?? 0.45 + Math.random() * 0.45)
        );
        const hasNewMoveTrace =
          Boolean(res.state.lastMoveTrace?.steps.length) &&
          res.state.lastMoveTrace?.id !== gameState.lastMoveTrace?.id;
        set((s) => ({
          gameState: res.state,
          errorBanner: null,
          rollSeq: s.rollSeq + 1,
          lastRollPower: power,
          diceAnimating: true,
          awaitingPawnMove: hasNewMoveTrace,
          displayCash: snapshotCash(gameState.players),
          takeoverNotice: transfer ?? s.takeoverNotice,
        }));
      } else {
        const hasNewMoveTrace =
          Boolean(res.state.lastMoveTrace?.steps.length) &&
          res.state.lastMoveTrace?.id !== gameState.lastMoveTrace?.id;
        set((s) => ({
          gameState: res.state,
          errorBanner: null,
          awaitingPawnMove: hasNewMoveTrace,
          displayCash: snapshotCash(res.state.players),
          takeoverNotice: transfer ?? s.takeoverNotice,
        }));
      }
      scheduleLocalBotStep();
    },
  };
});
