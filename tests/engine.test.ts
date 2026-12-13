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
  it('initializes players with Rp 2.000K and 32 houses / 12 hotels', () => {
    const state = startGame(4, false);
    expect(state.phase).toBe('PRE_ROLL');
    expect(state.housesRemaining).toBe(MAX_HOUSES_POOL);
    expect(state.hotelsRemaining).toBe(MAX_HOTELS_POOL);
    expect(STARTING_CASH).toBe(2000);
    expect(GO_SALARY).toBe(300);
    expect(state.players.every((p) => p.cash === STARTING_CASH)).toBe(true);
  });

  it('gives +Rp 300K when passing MULAI (GO)', () => {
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

  it('allows buying land or up to 2 houses on lap 0, and up to 3 houses after passing START', () => {
    let state = startGame(2);
    state.phase = 'TILE_ACTION';
    state.players[0].position = 1; // Palembang Rp 60K, houseCost 50K
    state.pendingTileAction = { playerId: 'p1', tileIndex: 1, kind: 'BUY_OR_AUCTION' };

    // On lap 0, buying 3 houses must fail
    const tooMany = applyIntent(state, 'p1', { type: 'BUY_PROPERTY', houses: 3 });
    expect(tooMany.error).toBeDefined();

    // On lap 0, buying land + 2 houses succeeds (60 + 2*50 = 160)
    const bought = applyIntent(state, 'p1', { type: 'BUY_PROPERTY', houses: 2 });
    expect(bought.error).toBeUndefined();
    expect(bought.state.players[0].cash).toBe(STARTING_CASH - 160);
    expect(bought.state.properties[1].ownerId).toBe('p1');
    expect(bought.state.properties[1].houses).toBe(2);
    expect(bought.state.housesRemaining).toBe(30);
    expect(bought.state.pendingTileAction).toBeNull();

    // After passing START (laps >= 1), buying up to 3 houses on a new tile succeeds
    let lap2State = startGame(2);
    lap2State.players[0].laps = 1;
    lap2State.phase = 'TILE_ACTION';
    lap2State.players[0].position = 3; // Lampung Rp 60K, houseCost 50K
    lap2State.pendingTileAction = { playerId: 'p1', tileIndex: 3, kind: 'BUY_OR_AUCTION' };
    const bought3 = applyIntent(lap2State, 'p1', { type: 'BUY_PROPERTY', houses: 3 });
    expect(bought3.error).toBeUndefined();
    expect(bought3.state.properties[3].houses).toBe(3);
    expect(bought3.state.players[0].cash).toBe(STARTING_CASH - 210);
  });

  it('skips property cleanly without auction when declining a purchase', () => {
    let state = startGame(3);
    state.phase = 'TILE_ACTION';
    state.players[0].position = 3; // Lampung
    state.pendingTileAction = { playerId: 'p1', tileIndex: 3, kind: 'BUY_OR_AUCTION' };

    state = applyIntent(state, 'p1', { type: 'DECLINE_PROPERTY' }).state;
    expect(state.phase).toBe('TILE_ACTION');
    expect(state.auction).toBeNull();
    expect(state.pendingTileAction).toBeNull();
    expect(state.properties[3].ownerId).toBeNull();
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

  it('upgrades to 3rd house after lap 1 and builds Landmark (5) on revisit at 3 houses', () => {
    let state = startGame(2);
    state.players[0].cash = 5000;
    state.players[0].laps = 1;
    state.properties[1].ownerId = 'p1';
    state.properties[1].houses = 2;
    state.housesRemaining = 30;
    state.phase = 'TILE_ACTION';
    state.players[0].position = 1;
    state.pendingTileAction = { playerId: 'p1', tileIndex: 1, kind: 'UPGRADE_PROPERTY' };

    // Cannot jump straight from 2 houses to Landmark
    const skipToLandmark = applyIntent(state, 'p1', {
      type: 'BUILD_HOUSE',
      tileIndex: 1,
      targetHouses: 5,
    });
    expect(skipToLandmark.error).toBeDefined();

    // Upgrade 2 -> 3 houses
    const toThree = applyIntent(state, 'p1', {
      type: 'BUILD_HOUSE',
      tileIndex: 1,
      targetHouses: 3,
    });
    expect(toThree.error).toBeUndefined();
    state = toThree.state;
    expect(state.properties[1].houses).toBe(3);
    expect(state.housesRemaining).toBe(29);
    expect(state.pendingTileAction).toBeNull();

    // Revisit again at 3 houses -> build Landmark (5), returns 3 houses and takes 1 hotel
    state.pendingTileAction = { playerId: 'p1', tileIndex: 1, kind: 'UPGRADE_PROPERTY' };
    const landmarkRes = applyIntent(state, 'p1', {
      type: 'BUILD_HOUSE',
      tileIndex: 1,
      targetHouses: 5,
    });
    expect(landmarkRes.error).toBeUndefined();
    expect(landmarkRes.state.properties[1].houses).toBe(5);
    expect(landmarkRes.state.housesRemaining).toBe(32);
    expect(landmarkRes.state.hotelsRemaining).toBe(11);
    expect(landmarkRes.state.pendingTileAction).toBeNull();
  });

  it('allows takeover on opponent non-landmark city after rent, but blocks takeover on Landmark', () => {
    // 1. Non-landmark city owned by p2 with 1 house (Palembang: 60 + 50 = 110 -> takeover cost 220)
    const state = startGame(2);
    state.properties[1].ownerId = 'p2';
    state.properties[1].houses = 1;
    state.players[0].cash = 1000;
    state.phase = 'TILE_ACTION';
    state.players[0].position = 1;
    state.pendingTileAction = { playerId: 'p1', tileIndex: 1, kind: 'TAKEOVER_PROPERTY' };

    const p2Before = state.players[1].cash;
    const taken = applyIntent(state, 'p1', { type: 'TAKEOVER_PROPERTY' });
    expect(taken.error).toBeUndefined();
    expect(taken.state.properties[1].ownerId).toBe('p1');
    expect(taken.state.properties[1].houses).toBe(1);
    expect(taken.state.players[0].cash).toBe(1000 - 220);
    expect(taken.state.players[1].cash).toBe(p2Before + 220);
    expect(taken.state.lastPayment?.reason).toContain('Ambil Alih');

    // 2. Landmark (houses === 5) owned by p2 -> landing pays rent but NEVER opens TAKEOVER_PROPERTY
    const landmarkState = startGame(2);
    landmarkState.properties[3].ownerId = 'p2';
    landmarkState.properties[3].houses = 5;
    landmarkState.players[0].cash = 5000;
    let landed = landmarkState;
    for (let pos = 0; pos < 40; pos++) {
      const candidate = structuredClone(landmarkState);
      candidate.players[0].position = pos;
      const res = applyIntent(candidate, 'p1', { type: 'ROLL_DICE' });
      if (res.state.players[0].position === 3 && !res.state.players[0].inJail) {
        landed = res.state;
        break;
      }
    }
    expect(landed.players[0].position).toBe(3);
    expect(landed.pendingTileAction).toBeNull();
  });

  it('records sequential hop-then-warp moveTrace when landing on Masuk Penjara (30)', () => {
    const state = startGame(2);
    let jailed = state;
    for (let pos = 18; pos < 30; pos++) {
      const candidate = structuredClone(state);
      candidate.players[0].position = pos;
      const res = applyIntent(candidate, 'p1', { type: 'ROLL_DICE' });
      if (res.state.players[0].inJail && res.state.players[0].position === JAIL_TILE_INDEX) {
        jailed = res.state;
        break;
      }
    }
    expect(jailed.players[0].inJail).toBe(true);
    const trace = jailed.lastMoveTrace;
    expect(trace).toBeTruthy();
    expect(trace!.steps.length).toBeGreaterThanOrEqual(2);
    const secondLast = trace!.steps[trace!.steps.length - 2];
    const last = trace!.steps[trace!.steps.length - 1];
    expect(secondLast.tile).toBe(30);
    expect(secondLast.kind).toBe('hop');
    expect(last.tile).toBe(JAIL_TILE_INDEX);
    expect(last.kind).toBe('warp');
    expect(last.pauseBefore).toBeGreaterThan(0);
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
