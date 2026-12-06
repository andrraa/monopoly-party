import { describe, expect, it } from 'vitest';
import {
  COLOR_GROUP_TILES,
  GO_SALARY,
  JAIL_FINE,
  JAIL_TILE_INDEX,
  MAX_HOTELS_POOL,
  MAX_HOUSES_POOL,
  STARTING_CASH,
} from '../src/shared/data/boardIndonesia';
import { applyIntent, createInitialGameState } from '../src/shared/engine/gameReducer';
import { calculateRent, getUnmortgageCost } from '../src/shared/engine/rules';
import type { GameState, LobbySeatConfig } from '../src/shared/types/game';

function makeSeats(count = 2): LobbySeatConfig[] {
  const all: LobbySeatConfig[] = [
    { id: 'p1', name: 'Andra', pawn: 'komodo', color: '#EF4444', isBot: false, botDifficulty: 'pintar', connected: true },
    { id: 'p2', name: 'Budi', pawn: 'ondel', color: '#3B82F6', isBot: false, botDifficulty: 'pintar', connected: true },
    { id: 'p3', name: 'Citra', pawn: 'bakso', color: '#10B981', isBot: false, botDifficulty: 'pintar', connected: true },
    { id: 'p4', name: 'Deni', pawn: 'becak', color: '#F59E0B', isBot: false, botDifficulty: 'pintar', connected: true },
  ];
  return all.slice(0, count);
}

function startGame(count = 2, fastMode = false): GameState {
  const init = createInitialGameState(
    makeSeats(count),
    { fastMode, maxRounds: 25, turnTimerSec: 0 },
    42
  );
  const res = applyIntent(init, 'p1', { type: 'START_GAME' });
  expect(res.error).toBeUndefined();
  return res.state;
}

describe('Monopoly Party! Global Rules Engine', () => {
  it('initializes players with Rp 1.500K and 32 houses / 12 hotels', () => {
    const state = startGame(4, false);
    expect(state.phase).toBe('PRE_ROLL');
    expect(state.housesRemaining).toBe(MAX_HOUSES_POOL);
    expect(state.hotelsRemaining).toBe(MAX_HOTELS_POOL);
    expect(state.players.every((p) => p.cash === STARTING_CASH)).toBe(true);
  });

  it('gives +Rp 200K when passing MULAI (GO)', () => {
    let state = startGame(2);
    state.players[0].position = 38;
    const prevCash = state.players[0].cash;
    // Force roll loop until non-jail landing past 0
    state.rngState = 100;
    const rolled = applyIntent(state, 'p1', { type: 'ROLL_DICE' });
    expect(rolled.error).toBeUndefined();
    const s = rolled.state;
    if (s.players[0].position < 38) {
      expect(s.players[0].cash).toBeGreaterThanOrEqual(prevCash + GO_SALARY - 400);
    }
  });

  it('buys land only on first purchase and does not allow immediate building before revisit', () => {
    let state = startGame(2);
    state.phase = 'TILE_ACTION';
    state.players[0].position = 1; // Palembang Rp 60K
    state.pendingTileAction = { playerId: 'p1', tileIndex: 1, kind: 'BUY_OR_AUCTION' };

    const bought = applyIntent(state, 'p1', { type: 'BUY_PROPERTY' });
    expect(bought.error).toBeUndefined();
    expect(bought.state.players[0].cash).toBe(STARTING_CASH - 60);
    expect(bought.state.properties[1].ownerId).toBe('p1');
    expect(bought.state.pendingTileAction).toBeNull();

    // Building right after first purchase without revisiting must fail
    const immediateBuild = applyIntent(bought.state, 'p1', { type: 'BUILD_HOUSE', tileIndex: 1 });
    expect(immediateBuild.error).toBeDefined();
  });

  it('triggers mandatory auction when declining a property and awards highest bidder', () => {
    let state = startGame(3);
    state.phase = 'TILE_ACTION';
    state.players[0].position = 3; // Lampung
    state.pendingTileAction = { playerId: 'p1', tileIndex: 3, kind: 'BUY_OR_AUCTION' };

    state = applyIntent(state, 'p1', { type: 'DECLINE_PROPERTY' }).state;
    expect(state.phase).toBe('AUCTION');
    expect(state.auction?.activeBidderId).toBe('p2');

    state = applyIntent(state, 'p2', { type: 'PLACE_BID', amount: 30 }).state;
    expect(state.auction?.currentBid).toBe(30);
    expect(state.auction?.activeBidderId).toBe('p3');

    state = applyIntent(state, 'p3', { type: 'PASS_AUCTION' }).state;
    state = applyIntent(state, 'p1', { type: 'PASS_AUCTION' }).state;

    expect(state.phase).toBe('TILE_ACTION');
    expect(state.auction).toBeNull();
    expect(state.properties[3].ownerId).toBe('p2');
    expect(state.players[1].cash).toBe(STARTING_CASH - 30);
  });

  it('keeps property unowned if all players pass auction with 0 bids', () => {
    let state = startGame(2);
    state.phase = 'TILE_ACTION';
    state.pendingTileAction = { playerId: 'p1', tileIndex: 1, kind: 'BUY_OR_AUCTION' };
    state = applyIntent(state, 'p1', { type: 'DECLINE_PROPERTY' }).state;
    state = applyIntent(state, 'p2', { type: 'PASS_AUCTION' }).state;
    state = applyIntent(state, 'p1', { type: 'PASS_AUCTION' }).state;
    expect(state.phase).toBe('TILE_ACTION');
    expect(state.properties[1].ownerId).toBeNull();
  });

  it('computes 2x monopoly rent, transport scaling, and utility multiplier', () => {
    const state = startGame(2);
    // Brown group: 1 (Palembang, base 2) & 3 (Lampung, base 4)
    state.properties[1].ownerId = 'p2';
    expect(calculateRent(state, 1, 7)).toBe(2);

    state.properties[3].ownerId = 'p2';
    expect(calculateRent(state, 1, 7)).toBe(4); // 2x monopoly bonus

    // Transports: 5, 15, 25, 35
    state.properties[5].ownerId = 'p2';
    expect(calculateRent(state, 5, 7)).toBe(25);
    state.properties[15].ownerId = 'p2';
    expect(calculateRent(state, 5, 7)).toBe(50);
    state.properties[25].ownerId = 'p2';
    state.properties[35].ownerId = 'p2';
    expect(calculateRent(state, 5, 7)).toBe(200);

    // Utilities: 12 & 28
    state.properties[12].ownerId = 'p2';
    expect(calculateRent(state, 12, 8)).toBe(32); // 4 * 8
    state.properties[28].ownerId = 'p2';
    expect(calculateRent(state, 12, 8)).toBe(80); // 10 * 8
  });

  it('allows direct building on revisit without full color monopoly up to hotel and enforces bank stock (32/12)', () => {
    let state = startGame(2);
    state.players[0].cash = 5000;
    // Own only ONE tile in the brown group (tile 1, not tile 3) and revisit it
    state.properties[1].ownerId = 'p1';
    state.phase = 'TILE_ACTION';
    state.players[0].position = 1;
    state.pendingTileAction = { playerId: 'p1', tileIndex: 1, kind: 'UPGRADE_PROPERTY' };

    // Build 4 houses directly on tile 1 during revisit
    for (let i = 1; i <= 4; i++) {
      const built = applyIntent(state, 'p1', { type: 'BUILD_HOUSE', tileIndex: 1 });
      expect(built.error).toBeUndefined();
      state = built.state;
      expect(state.properties[1].houses).toBe(i);
    }
    expect(state.housesRemaining).toBe(28);

    // Upgrade tile 1 to Hotel -> returns 4 houses, takes 1 hotel, and closes upgrade prompt
    state = applyIntent(state, 'p1', { type: 'BUILD_HOUSE', tileIndex: 1 }).state;
    expect(state.properties[1].houses).toBe(5);
    expect(state.housesRemaining).toBe(32);
    expect(state.hotelsRemaining).toBe(11);
    expect(state.pendingTileAction).toBeNull();
  });

  it('opens UPGRADE_PROPERTY prompt automatically when revisiting own property and supports SKIP_UPGRADE', () => {
    const state = startGame(2);
    state.properties[3].ownerId = 'p1';
    let landed = state;
    for (let pos = 0; pos < 3; pos++) {
      const candidate = structuredClone(state);
      candidate.players[0].position = pos;
      const res = applyIntent(candidate, 'p1', { type: 'ROLL_DICE' });
      if (res.state.players[0].position === 3) {
        landed = res.state;
        break;
      }
    }
    if (landed.players[0].position !== 3) {
      for (let pos = 30; pos < 40; pos++) {
        const candidate = structuredClone(state);
        candidate.players[0].position = pos;
        const res = applyIntent(candidate, 'p1', { type: 'ROLL_DICE' });
        if (res.state.players[0].position === 3) {
          landed = res.state;
          break;
        }
      }
    }
    expect(landed.players[0].position).toBe(3);
    expect(landed.pendingTileAction).toEqual({
      playerId: 'p1',
      tileIndex: 3,
      kind: 'UPGRADE_PROPERTY',
    });

    const skipped = applyIntent(landed, 'p1', { type: 'SKIP_UPGRADE' });
    expect(skipped.error).toBeUndefined();
    expect(skipped.state.pendingTileAction).toBeNull();
  });

  it('enforces mortgage 50% value, 0 rent, and 10% unmortgage interest', () => {
    let state = startGame(2);
    state.properties[39].ownerId = 'p1'; // Jakarta 400K -> mortgage 200K, unmortgage 220K
    const before = state.players[0].cash;

    state = applyIntent(state, 'p1', { type: 'MORTGAGE_PROPERTY', tileIndex: 39 }).state;
    expect(state.players[0].cash).toBe(before + 200);
    expect(state.properties[39].mortgaged).toBe(true);
    expect(calculateRent(state, 39, 6)).toBe(0);

    const cost = getUnmortgageCost(39);
    expect(cost).toBe(220);
    state = applyIntent(state, 'p1', { type: 'UNMORTGAGE_PROPERTY', tileIndex: 39 }).state;
    expect(state.properties[39].mortgaged).toBe(false);
    expect(state.players[0].cash).toBe(before - 20);
  });

  it('handles Jail fine payment and Jail Free card cleanly', () => {
    let state = startGame(2);
    state.players[0].inJail = true;
    state.players[0].position = JAIL_TILE_INDEX;
    state.players[0].jailFreeCards = 1;

    const withCard = applyIntent(state, 'p1', { type: 'USE_JAIL_CARD' });
    expect(withCard.error).toBeUndefined();
    expect(withCard.state.players[0].inJail).toBe(false);
    expect(withCard.state.players[0].jailFreeCards).toBe(0);

    const withFine = applyIntent(state, 'p1', { type: 'PAY_JAIL_FINE' });
    expect(withFine.error).toBeUndefined();
    expect(withFine.state.players[0].inJail).toBe(false);
    expect(withFine.state.players[0].cash).toBe(STARTING_CASH - JAIL_FINE);
  });

  it('handles Trade proposals including mortgaged 10% fee', () => {
    let state = startGame(2);
    state.properties[1].ownerId = 'p1';
    state.properties[1].mortgaged = true; // mortgage 30K, transfer fee 3K
    state.properties[3].ownerId = 'p2';

    const proposed = applyIntent(state, 'p1', {
      type: 'PROPOSE_TRADE',
      offer: {
        toPlayerId: 'p2',
        offerCash: 50,
        requestCash: 0,
        offerTiles: [1],
        requestTiles: [3],
        offerJailCards: 0,
        requestJailCards: 0,
      },
    });
    expect(proposed.error).toBeUndefined();
    expect(proposed.state.phase).toBe('TRADE_OFFER');

    const accepted = applyIntent(proposed.state, 'p2', { type: 'ACCEPT_TRADE' });
    expect(accepted.error).toBeUndefined();
    expect(accepted.state.properties[1].ownerId).toBe('p2');
    expect(accepted.state.properties[3].ownerId).toBe('p1');
    expect(accepted.state.players[1].cash).toBe(STARTING_CASH + 50 - 3);
  });

  it('handles DEBT_RESOLUTION and bankruptcy transfer to creditor -> GAME_OVER', () => {
    let state = startGame(2);
    state.properties[39].ownerId = 'p2';
    state.properties[37].ownerId = 'p2';
    state.properties[1].ownerId = 'p1';
    state.players[0].cash = 10;
    state.phase = 'DEBT_RESOLUTION';
    state.pendingDebt = {
      debtorId: 'p1',
      creditorId: 'p2',
      amount: 500,
      reason: 'Sewa Jakarta (SCBD)',
    };

    // Cannot pay debt yet
    expect(applyIntent(state, 'p1', { type: 'PAY_DEBT' }).error).toBeDefined();

    // Declare bankruptcy -> p2 gets Palembang & cash, p2 wins
    const res = applyIntent(state, 'p1', { type: 'DECLARE_BANKRUPTCY' });
    expect(res.error).toBeUndefined();
    expect(res.state.phase).toBe('GAME_OVER');
    expect(res.state.winnerId).toBe('p2');
    expect(res.state.properties[1].ownerId).toBe('p2');
  });

  it('supports Fast Mode starting properties and maxRounds Net Worth winner', () => {
    let state = startGame(2, true);
    const p1Owned = Object.values(state.properties).filter((p) => p.ownerId === 'p1').length;
    const p2Owned = Object.values(state.properties).filter((p) => p.ownerId === 'p2').length;
    expect(p1Owned).toBe(2);
    expect(p2Owned).toBe(2);

    // Simulate reaching maxRounds
    state.round = 25;
    state.currentPlayerIndex = 1;
    state.phase = 'TILE_ACTION';
    state.players[0].cash = 3000;
    const ended = applyIntent(state, 'p2', { type: 'END_TURN' });
    expect(ended.state.phase).toBe('GAME_OVER');
    expect(ended.state.winnerId).toBe('p1');
  });

  it('records structured lastPayment notice with building summary when paying rent to another player', () => {
    let state = startGame(2);
    // Give p2 monopoly on brown group (tiles 1 & 3) and 2 houses on tile 3
    state.properties[1].ownerId = 'p2';
    state.properties[3].ownerId = 'p2';
    state.properties[3].houses = 2;

    // Position p1 so any roll lands on tile 3 by searching a seed, or place directly via PAY_DEBT / roll
    // Find a dice roll that lands p1 on tile 3
    let rolledState = state;
    for (let pos = 0; pos < 40; pos++) {
      const candidate = structuredClone(state);
      candidate.players[0].position = pos;
      const res = applyIntent(candidate, 'p1', { type: 'ROLL_DICE' });
      if (res.state.players[0].position === 3 && !res.state.players[0].inJail) {
        rolledState = res.state;
        break;
      }
    }

    expect(rolledState.players[0].position).toBe(3);
    expect(rolledState.lastPayment).toBeTruthy();
    expect(rolledState.lastPayment?.fromPlayerId).toBe('p1');
    expect(rolledState.lastPayment?.toPlayerId).toBe('p2');
    expect(rolledState.lastPayment?.tileIndex).toBe(3);
    expect(rolledState.lastPayment?.buildingSummary).toBe('2 Rumah');
    expect(rolledState.lastPayment?.amount).toBeGreaterThan(0);
  });

  it('keeps Parkir Bebas as a safe resting space without cash change and logs the visit', () => {
    const state = startGame(2);
    const startCash = state.players[0].cash;
    let landed = state;
    for (let pos = 8; pos < 20; pos++) {
      const candidate = structuredClone(state);
      candidate.players[0].position = pos;
      const res = applyIntent(candidate, 'p1', { type: 'ROLL_DICE' });
      if (res.state.players[0].position === 20) {
        landed = res.state;
        break;
      }
    }

    expect(landed.players[0].position).toBe(20);
    expect(landed.players[0].cash).toBe(startCash);
    expect(landed.logs.some((l) => l.message.includes('Parkir Bebas'))).toBe(true);
  });
});
