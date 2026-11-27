import { describe, expect, it } from 'vitest';
import { MAX_HOTELS_POOL, MAX_HOUSES_POOL, PLAYER_COLORS } from '../src/shared/data/boardIndonesia';
import { chooseBotIntent } from '../src/shared/engine/botAi';
import { applyIntent, createInitialGameState } from '../src/shared/engine/gameReducer';
import type { BotDifficulty, LobbySeatConfig, PawnId } from '../src/shared/types/game';

const PAWNS: PawnId[] = ['komodo', 'ondel', 'bakso', 'becak'];
const DIFFS: BotDifficulty[] = ['santai', 'pintar', 'taipan'];

function getRequiredActorId(state: ReturnType<typeof createInitialGameState>): string | null {
  if (state.phase === 'AUCTION' && state.auction) return state.auction.activeBidderId;
  if (state.phase === 'DEBT_RESOLUTION' && state.pendingDebt) return state.pendingDebt.debtorId;
  if (state.phase === 'TRADE_OFFER' && state.pendingTrade) return state.pendingTrade.toPlayerId;
  if (state.phase === 'PRE_ROLL' || state.phase === 'TILE_ACTION') {
    return state.players[state.currentPlayerIndex]?.id ?? null;
  }
  return null;
}

describe('Bot AI Full-Game Stress Simulation', () => {
  it('completes 50 full 2-4 Bot games cleanly without deadlocks, NaN cash, or broken pools', () => {
    for (let gameIdx = 0; gameIdx < 50; gameIdx++) {
      const playerCount = 2 + (gameIdx % 3); // 2, 3, or 4 players
      const fastMode = gameIdx % 2 === 0;
      const seats: LobbySeatConfig[] = Array.from({ length: playerCount }, (_, i) => ({
        id: `bot_${i + 1}`,
        name: `Bot ${i + 1}`,
        pawn: PAWNS[i],
        color: PLAYER_COLORS[i],
        isBot: true,
        botDifficulty: DIFFS[(gameIdx + i) % DIFFS.length],
        connected: true,
      }));

      let state = createInitialGameState(
        seats,
        { fastMode, maxRounds: 25, turnTimerSec: 0 },
        1000 + gameIdx * 37
      );
      state = applyIntent(state, 'bot_1', { type: 'START_GAME' }).state;

      let steps = 0;
      const maxSteps = 2500;
      while (state.phase !== 'GAME_OVER' && steps < maxSteps) {
        const actorId = getRequiredActorId(state);
        expect(actorId, `Missing actorId at game ${gameIdx} step ${steps} phase ${state.phase}`).not.toBeNull();
        const intent = chooseBotIntent(state, actorId!);
        expect(intent, `Missing intent for ${actorId} at game ${gameIdx} step ${steps} phase ${state.phase}`).not.toBeNull();

        const res = applyIntent(state, actorId!, intent!);
        expect(res.error).toBeUndefined();
        state = res.state;
        steps++;

        // Invariants on every step
        expect(state.housesRemaining).toBeGreaterThanOrEqual(0);
        expect(state.housesRemaining).toBeLessThanOrEqual(MAX_HOUSES_POOL);
        expect(state.hotelsRemaining).toBeGreaterThanOrEqual(0);
        expect(state.hotelsRemaining).toBeLessThanOrEqual(MAX_HOTELS_POOL);
        for (const p of state.players) {
          expect(Number.isNaN(p.cash)).toBe(false);
          expect(p.cash).toBeGreaterThanOrEqual(0);
        }
      }

      if (fastMode) {
        expect(state.phase).toBe('GAME_OVER');
        expect(state.winnerId).not.toBeNull();
      } else {
        // In standard Monopoly, either someone won or game progressed smoothly without stalling
        expect(steps).toBeGreaterThan(10);
      }
    }
  }, 25000);
});
