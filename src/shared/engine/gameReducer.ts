import {
  BOARD_TILES,
  COLOR_GROUP_TILES,
  GO_SALARY,
  JAIL_FINE,
  JAIL_TILE_INDEX,
  MAX_HOTELS_POOL,
  MAX_HOUSES_POOL,
  OWNABLE_TILES,
  PLAYER_COLORS,
  STARTING_CASH,
  formatRupiah,
  getTile,
  isOwnableTile,
} from '../data/boardIndonesia';
import { CARD_BY_ID, CHANCE_CARDS, COMMUNITY_CARDS } from '../data/cardsIndonesia';
import type {
  AuctionState,
  GameLogEntry,
  GameSettings,
  GameState,
  LobbySeatConfig,
  MoveAnimationStep,
  PlayerIntent,
  PlayerState,
  PropertyState,
} from '../types/game';
import { rollDicePair, shuffleArray } from './prng';
import {
  calculateNetWorth,
  calculateRent,
  canBuildHouse,
  canMortgageProperty,
  canSellHouse,
  canTakeoverProperty,
  canUnmortgageProperty,
  countPlayerBuildings,
  findNearestTileOfType,
  getActivePlayers,
  getAllowedUpgradeTargets,
  getCurrentPlayer,
  getMaxInitialBuyHousesForPlayer,
  getMaxRegularHousesForPlayer,
  getMortgageTransferFee,
  getMortgageValue,
  getPlayerById,
  isTileTradeable,
  ownsColorGroup,
} from './rules';

export interface ReduceResult {
  state: GameState;
  error?: string;
}

function cloneState(state: GameState): GameState {
  return structuredClone(state);
}

function addLog(
  state: GameState,
  message: string,
  kind: GameLogEntry['kind'] = 'info',
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: state.nextLogId++,
    round: state.round,
    message,
    playerId,
    kind,
  };
  state.logs = [...state.logs.slice(-59), entry];
}

export function createInitialGameState(
  seats: LobbySeatConfig[],
  settings: GameSettings,
  seed = 123456789
): GameState {
  const properties: Record<number, PropertyState> = {};
  for (const idx of OWNABLE_TILES) {
    properties[idx] = { ownerId: null, houses: 0, mortgaged: false };
  }

  let rngState = seed | 0;
  const chanceShuffle = shuffleArray(
    CHANCE_CARDS.map((c) => c.id),
    rngState
  );
  rngState = chanceShuffle.nextState;
  const commShuffle = shuffleArray(
    COMMUNITY_CARDS.map((c) => c.id),
    rngState
  );
  rngState = commShuffle.nextState;

  const players: PlayerState[] = seats.slice(0, 4).map((seat, i) => ({
    id: seat.id,
    name: seat.name,
    pawn: seat.pawn,
    color: seat.color || PLAYER_COLORS[i % PLAYER_COLORS.length],
    isBot: seat.isBot,
    botDifficulty: seat.isBot ? seat.botDifficulty : undefined,
    cash: STARTING_CASH,
    position: 0,
    laps: 0,
    inJail: false,
    jailTurns: 0,
    jailFreeCards: 0,
    bankrupt: false,
    connected: seat.connected,
  }));

  return {
    phase: 'LOBBY',
    settings,
    seed,
    rngState,
    players,
    currentPlayerIndex: 0,
    properties,
    housesRemaining: MAX_HOUSES_POOL,
    hotelsRemaining: MAX_HOTELS_POOL,
    chanceDeck: chanceShuffle.items,
    communityDeck: commShuffle.items,
    doublesCount: 0,
    rolledDoublesThisTurn: false,
    lastDice: null,
    lastMoveFrom: null,
    lastMoveTrace: null,
    lastCard: null,
    lastPayment: null,
    pendingTileAction: null,
    auction: null,
    pendingAuctionQueue: [],
    pendingDebt: null,
    pendingTrade: null,
    rentMultiplierOverride: null,
    utilityRollOverride: null,
    round: 1,
    turnCount: 0,
    winnerId: null,
    logs: [],
    nextLogId: 1,
  };
}

function dealFastModeProperties(state: GameState): void {
  const shuffled = shuffleArray(OWNABLE_TILES, state.rngState);
  state.rngState = shuffled.nextState;
  const pool = shuffled.items;
  let cursor = 0;

  for (const player of state.players) {
    for (let k = 0; k < 2 && cursor < pool.length; k++) {
      const tileIdx = pool[cursor++];
      const tile = getTile(tileIdx);
      const discounted = Math.floor((tile.price ?? 100) / 2);
      if (player.cash >= discounted) {
        player.cash -= discounted;
        state.properties[tileIdx].ownerId = player.id;
        addLog(
          state,
          `[Fast Mode] ${player.name} memulai dengan ${tile.name} (${formatRupiah(discounted)}).`,
          'property',
          player.id
        );
      }
    }
  }
}

function startAuctionForTile(state: GameState, tileIndex: number): void {
  const active = getActivePlayers(state);
  if (active.length === 0) return;

  // Bid order starts with next active player after current player (or first active)
  const total = state.players.length;
  const bidOrder: string[] = [];
  for (let offset = 1; offset <= total; offset++) {
    const p = state.players[(state.currentPlayerIndex + offset) % total];
    if (!p.bankrupt) bidOrder.push(p.id);
  }

  const auction: AuctionState = {
    tileIndex,
    currentBid: 0,
    highestBidderId: null,
    activeBidderId: bidOrder[0],
    passedPlayerIds: [],
    bidOrder,
  };
  state.auction = auction;
  state.phase = 'AUCTION';
  const tile = getTile(tileIndex);
  addLog(state, `Lelang dimulai untuk ${tile.name}!`, 'property');
}

function beginMoveTrace(state: GameState, playerId: string, fromTile: number): void {
  state.lastMoveTrace = {
    id: state.nextLogId,
    playerId,
    fromTile,
    steps: [],
  };
}

function appendMoveSteps(state: GameState, playerId: string, steps: MoveAnimationStep[]): void {
  if (!state.lastMoveTrace || state.lastMoveTrace.playerId !== playerId) {
    beginMoveTrace(state, playerId, state.lastMoveFrom ?? 0);
  }
  state.lastMoveTrace!.steps.push(...steps);
}

function sendPlayerToJail(state: GameState, player: PlayerState, reason: string): void {
  appendMoveSteps(state, player.id, [{ tile: JAIL_TILE_INDEX, kind: 'warp', pauseBefore: 0.55 }]);
  player.position = JAIL_TILE_INDEX;
  player.inJail = true;
  player.jailTurns = 0;
  state.doublesCount = 0;
  state.rolledDoublesThisTurn = false;
  state.pendingTileAction = null;
  addLog(state, `${player.name} masuk Penjara! (${reason})`, 'jail', player.id);
}

function recordPlayerPayment(
  state: GameState,
  fromPlayerId: string,
  toPlayerId: string | 'ALL_OTHERS',
  amount: number,
  reason: string,
  tileIndex?: number,
  buildingSummary?: string
): void {
  state.lastPayment = {
    id: state.nextLogId,
    fromPlayerId,
    toPlayerId,
    amount,
    reason,
    tileIndex,
    buildingSummary,
  };
}

function getRentBuildingSummary(state: GameState, tileIndex: number, ownerId: string): string {
  const tile = getTile(tileIndex);
  const prop = state.properties[tileIndex];
  if (tile.type === 'transport') return 'Transportasi';
  if (tile.type === 'utility') return 'Utilitas';
  if (prop.houses === 5) return 'Landmark';
  if (prop.houses > 0) return `${prop.houses} Rumah`;
  if (tile.group && ownsColorGroup(state, ownerId, tile.group)) return 'Tanah Monopoli (2×)';
  return 'Tanah';
}

function chargeOrDebt(
  state: GameState,
  debtor: PlayerState,
  creditorId: string | 'BANK',
  amount: number,
  reason: string,
  afterPayMoveDice?: [number, number] | null,
  paymentMeta?: { tileIndex?: number; buildingSummary?: string }
): void {
  if (amount <= 0) {
    if (afterPayMoveDice) {
      movePlayerAndResolve(state, debtor, afterPayMoveDice[0] + afterPayMoveDice[1], afterPayMoveDice);
    }
    return;
  }

  if (debtor.cash >= amount) {
    debtor.cash -= amount;
    if (creditorId !== 'BANK') {
      const creditor = getPlayerById(state, creditorId);
      if (creditor && !creditor.bankrupt) {
        creditor.cash += amount;
        recordPlayerPayment(
          state,
          debtor.id,
          creditor.id,
          amount,
          reason,
          paymentMeta?.tileIndex,
          paymentMeta?.buildingSummary
        );
        addLog(
          state,
          `${debtor.name} membayar ${formatRupiah(amount)} kepada ${creditor.name} (${reason}).`,
          'money',
          debtor.id
        );
      }
    } else {
      addLog(
        state,
        `${debtor.name} membayar ${formatRupiah(amount)} ke Bank (${reason}).`,
        'money',
        debtor.id
      );
    }
    if (afterPayMoveDice) {
      movePlayerAndResolve(state, debtor, afterPayMoveDice[0] + afterPayMoveDice[1], afterPayMoveDice);
    }
  } else {
    state.pendingDebt = {
      debtorId: debtor.id,
      creditorId,
      amount,
      reason,
      afterPayMoveDice: afterPayMoveDice ?? null,
    };
    state.phase = 'DEBT_RESOLUTION';
    addLog(
      state,
      `${debtor.name} kekurangan dana! Harus melunasi ${formatRupiah(amount)} (${reason}).`,
      'alert',
      debtor.id
    );
  }
}

function movePlayerAndResolve(
  state: GameState,
  player: PlayerState,
  steps: number,
  dicePair: [number, number],
  collectGo = true
): void {
  const from = player.position;
  state.lastMoveFrom = from;
  const rawDest = from + steps;
  const passedGo = steps > 0 && rawDest >= 40;
  const dest = ((rawDest % 40) + 40) % 40;

  const traceSteps: MoveAnimationStep[] = [];
  if (steps > 0) {
    for (let i = 1; i <= steps; i++) {
      const tile = (from + i) % 40;
      traceSteps.push({
        tile,
        kind: 'hop',
        passedGo: collectGo && tile === 0,
      });
    }
  } else if (steps < 0) {
    const count = Math.abs(steps);
    for (let i = 1; i <= count; i++) {
      const tile = (((from - i) % 40) + 40) % 40;
      traceSteps.push({
        tile,
        kind: 'hop',
        pauseBefore: i === 1 ? 0.45 : undefined,
      });
    }
  }
  if (traceSteps.length > 0) {
    appendMoveSteps(state, player.id, traceSteps);
  }

  player.position = dest;

  if (collectGo && passedGo) {
    player.cash += GO_SALARY;
    player.laps = (player.laps ?? 0) + 1;
    addLog(
      state,
      `${player.name} melewati MULAI dan menerima ${formatRupiah(GO_SALARY)}!`,
      'money',
      player.id
    );
  }

  resolveLandedTile(state, player, dicePair);
}

function movePlayerDirectly(
  state: GameState,
  player: PlayerState,
  tileIndex: number,
  collectGo: boolean,
  dicePair: [number, number]
): void {
  const from = player.position;
  state.lastMoveFrom = from;
  const passedGo = collectGo && tileIndex < from;
  appendMoveSteps(state, player.id, [
    { tile: tileIndex, kind: 'warp', pauseBefore: 0.45, passedGo },
  ]);
  player.position = tileIndex;

  if (passedGo) {
    player.cash += GO_SALARY;
    player.laps = (player.laps ?? 0) + 1;
    addLog(
      state,
      `${player.name} melewati MULAI dan menerima ${formatRupiah(GO_SALARY)}!`,
      'money',
      player.id
    );
  }

  resolveLandedTile(state, player, dicePair);
}

function drawAndApplyCard(
  state: GameState,
  player: PlayerState,
  deckName: 'chance' | 'community',
  dicePair: [number, number]
): void {
  const deck = deckName === 'chance' ? state.chanceDeck : state.communityDeck;
  const cardId = deck.shift();
  if (!cardId) return;
  const card = CARD_BY_ID[cardId];
  if (!card) return;

  // Return card to bottom of deck (except Get Out of Jail Free kept by player until used)
  if (card.effect.kind !== 'JAIL_FREE') {
    deck.push(cardId);
  }

  state.lastCard = {
    deck: deckName,
    id: card.id,
    title: card.title,
    description: card.description,
  };
  addLog(
    state,
    `${player.name} menarik ${deckName === 'chance' ? 'Kartu Kejutan' : 'Dana Nusantara'}: "${card.title}"`,
    'card',
    player.id
  );

  const eff = card.effect;
  switch (eff.kind) {
    case 'ADD_CASH': {
      player.cash += eff.amount;
      addLog(state, `${player.name} menerima ${formatRupiah(eff.amount)}.`, 'money', player.id);
      state.phase = 'TILE_ACTION';
      break;
    }
    case 'PAY_CASH': {
      chargeOrDebt(state, player, 'BANK', eff.amount, card.title);
      if (state.phase !== 'DEBT_RESOLUTION') state.phase = 'TILE_ACTION';
      break;
    }
    case 'MOVE_TO': {
      movePlayerDirectly(state, player, eff.tileIndex, eff.collectGo, dicePair);
      break;
    }
    case 'MOVE_BACK': {
      movePlayerAndResolve(state, player, -eff.steps, dicePair, false);
      break;
    }
    case 'MOVE_NEAREST': {
      const { tileIndex, passedGo } = findNearestTileOfType(player.position, eff.targetType);
      appendMoveSteps(state, player.id, [
        { tile: tileIndex, kind: 'warp', pauseBefore: 0.45, passedGo },
      ]);
      if (passedGo) {
        player.cash += GO_SALARY;
        player.laps = (player.laps ?? 0) + 1;
        addLog(
          state,
          `${player.name} melewati MULAI dan menerima ${formatRupiah(GO_SALARY)}!`,
          'money',
          player.id
        );
      }
      state.lastMoveFrom = player.position;
      player.position = tileIndex;

      if (eff.targetType === 'transport') {
        state.rentMultiplierOverride = eff.multiplier ?? 2;
      } else {
        const roll = rollDicePair(state.rngState);
        state.rngState = roll.nextState;
        state.lastDice = roll.dice;
        state.utilityRollOverride = roll.dice[0] + roll.dice[1];
      }
      resolveLandedTile(state, player, dicePair);
      break;
    }
    case 'GO_TO_JAIL': {
      sendPlayerToJail(state, player, card.title);
      state.phase = 'TILE_ACTION';
      break;
    }
    case 'JAIL_FREE': {
      player.jailFreeCards += 1;
      state.phase = 'TILE_ACTION';
      break;
    }
    case 'REPAIRS': {
      const { houses, hotels } = countPlayerBuildings(state, player.id);
      const total = houses * eff.perHouse + hotels * eff.perHotel;
      if (total > 0) {
        chargeOrDebt(state, player, 'BANK', total, card.title);
      }
      if (state.phase !== 'DEBT_RESOLUTION') state.phase = 'TILE_ACTION';
      break;
    }
    case 'COLLECT_FROM_PLAYERS': {
      const others = getActivePlayers(state).filter((p) => p.id !== player.id);
      for (const other of others) {
        const paid = Math.min(other.cash, eff.amount);
        other.cash -= paid;
        player.cash += paid;
      }
      addLog(
        state,
        `${player.name} menerima kado ${formatRupiah(eff.amount)} dari setiap pemain.`,
        'money',
        player.id
      );
      state.phase = 'TILE_ACTION';
      break;
    }
    case 'PAY_EACH_PLAYER': {
      const others = getActivePlayers(state).filter((p) => p.id !== player.id);
      const total = others.length * eff.amount;
      if (player.cash >= total) {
        player.cash -= total;
        for (const other of others) {
          other.cash += eff.amount;
        }
        if (others.length > 0) {
          recordPlayerPayment(
            state,
            player.id,
            others.length === 1 ? others[0].id : 'ALL_OTHERS',
            eff.amount,
            card.title
          );
        }
        addLog(
          state,
          `${player.name} membayar ${formatRupiah(eff.amount)} ke setiap pemain aktif.`,
          'money',
          player.id
        );
        state.phase = 'TILE_ACTION';
      } else {
        // Pay bank equivalent via DEBT_RESOLUTION or distribute after settlement
        chargeOrDebt(state, player, 'BANK', total, card.title);
      }
      break;
    }
  }
}

function resolveLandedTile(
  state: GameState,
  player: PlayerState,
  dicePair: [number, number]
): void {
  const tile = getTile(player.position);

  if (tile.type === 'go' || tile.type === 'jail' || tile.type === 'freeParking') {
    state.rentMultiplierOverride = null;
    state.utilityRollOverride = null;
    if (tile.type === 'freeParking') {
      addLog(state, `${player.name} istirahat di Parkir Bebas — aman tanpa biaya.`, 'info', player.id);
    }
    state.phase = 'TILE_ACTION';
    return;
  }

  if (tile.type === 'goToJail') {
    state.rentMultiplierOverride = null;
    state.utilityRollOverride = null;
    sendPlayerToJail(state, player, 'Mendarat di Masuk Penjara');
    state.phase = 'TILE_ACTION';
    return;
  }

  if (tile.type === 'tax') {
    state.rentMultiplierOverride = null;
    state.utilityRollOverride = null;
    chargeOrDebt(state, player, 'BANK', tile.taxAmount ?? 100, tile.name);
    if (state.phase !== 'DEBT_RESOLUTION') {
      state.phase = 'TILE_ACTION';
    }
    return;
  }

  if (tile.type === 'chance' || tile.type === 'community') {
    drawAndApplyCard(state, player, tile.type, dicePair);
    return;
  }

  if (isOwnableTile(tile)) {
    const prop = state.properties[tile.index];
    if (!prop.ownerId) {
      state.rentMultiplierOverride = null;
      state.utilityRollOverride = null;
      const price = tile.price ?? 0;
      if (player.cash < price) {
        addLog(
          state,
          `${player.name} tidak cukup dana membeli ${tile.name} (${formatRupiah(price)}).`,
          'property',
          player.id
        );
        state.phase = 'TILE_ACTION';
      } else {
        state.pendingTileAction = {
          playerId: player.id,
          tileIndex: tile.index,
          kind: 'BUY_OR_AUCTION',
        };
        state.phase = 'TILE_ACTION';
      }
      return;
    }

    if (prop.ownerId === player.id) {
      state.rentMultiplierOverride = null;
      state.utilityRollOverride = null;
      if (getAllowedUpgradeTargets(state, player.id, tile.index).length > 0) {
        state.pendingTileAction = {
          playerId: player.id,
          tileIndex: tile.index,
          kind: 'UPGRADE_PROPERTY',
        };
      }
      state.phase = 'TILE_ACTION';
      return;
    }

    const rent = calculateRent(state, tile.index, dicePair[0] + dicePair[1]);
    state.rentMultiplierOverride = null;
    state.utilityRollOverride = null;

    if (rent > 0) {
      const buildingSummary = getRentBuildingSummary(state, tile.index, prop.ownerId);
      chargeOrDebt(state, player, prop.ownerId, rent, `Sewa ${tile.name}`, null, {
        tileIndex: tile.index,
        buildingSummary,
      });
      if (state.phase !== 'DEBT_RESOLUTION') {
        if (canTakeoverProperty(state, player.id, tile.index).ok) {
          state.pendingTileAction = {
            playerId: player.id,
            tileIndex: tile.index,
            kind: 'TAKEOVER_PROPERTY',
          };
        }
        state.phase = 'TILE_ACTION';
      }
    } else {
      addLog(state, `${tile.name} sedang digadai — bebas sewa.`, 'info', player.id);
      state.phase = 'TILE_ACTION';
    }
  }
}

function advanceAuctionBidder(state: GameState): void {
  const auction = state.auction;
  if (!auction) return;

  const remaining = auction.bidOrder.filter((id) => !auction.passedPlayerIds.includes(id));

  // If 0 bidders left (everyone passed without bidding)
  if (remaining.length === 0) {
    const tile = getTile(auction.tileIndex);
    addLog(state, `Semua pemain lewat. ${tile.name} tetap milik Bank.`, 'property');
    state.auction = null;
    finishAuctionQueueOrResume(state);
    return;
  }

  // If 1 bidder left AND someone already placed a bid (and that person is the last remaining)
  if (remaining.length === 1 && auction.highestBidderId === remaining[0]) {
    concludeAuctionWinner(state, remaining[0], auction.currentBid, auction.tileIndex);
    return;
  }

  const currentIdx = auction.bidOrder.indexOf(auction.activeBidderId);
  for (let i = 1; i <= auction.bidOrder.length; i++) {
    const candidateId = auction.bidOrder[(currentIdx + i) % auction.bidOrder.length];
    if (!auction.passedPlayerIds.includes(candidateId)) {
      auction.activeBidderId = candidateId;
      return;
    }
  }
}

function concludeAuctionWinner(
  state: GameState,
  winnerId: string,
  amount: number,
  tileIndex: number
): void {
  const winner = getPlayerById(state, winnerId);
  const tile = getTile(tileIndex);
  if (winner && !winner.bankrupt && winner.cash >= amount) {
    winner.cash -= amount;
    state.properties[tileIndex].ownerId = winner.id;
    state.properties[tileIndex].mortgaged = false;
    state.properties[tileIndex].houses = 0;
    addLog(
      state,
      `${winner.name} memenangkan lelang ${tile.name} seharga ${formatRupiah(amount)}!`,
      'property',
      winner.id
    );
  }
  state.auction = null;
  finishAuctionQueueOrResume(state);
}

function finishAuctionQueueOrResume(state: GameState): void {
  if (state.pendingAuctionQueue.length > 0 && getActivePlayers(state).length > 1) {
    const nextTile = state.pendingAuctionQueue.shift()!;
    startAuctionForTile(state, nextTile);
    return;
  }
  if (getCurrentPlayer(state).bankrupt) {
    finalizeTurnAdvance(state);
    return;
  }
  state.phase = 'TILE_ACTION';
}

function checkGameOverByLastSurvivor(state: GameState): boolean {
  const active = getActivePlayers(state);
  if (active.length <= 1) {
    state.winnerId = active[0]?.id ?? null;
    state.phase = 'GAME_OVER';
    if (active[0]) {
      addLog(state, `SELAMAT! ${active[0].name} memenangkan Monopoly Party!`, 'money', active[0].id);
    }
    return true;
  }
  return false;
}

function finalizeTurnAdvance(state: GameState): void {
  const current = getCurrentPlayer(state);
  state.lastCard = null;
  state.pendingTileAction = null;

  if (checkGameOverByLastSurvivor(state)) return;

  // Extra turn on doubles if not jailed and not bankrupt
  if (state.rolledDoublesThisTurn && !current.inJail && !current.bankrupt) {
    state.rolledDoublesThisTurn = false;
    state.phase = 'PRE_ROLL';
    addLog(state, `${current.name} mendapat giliran lempar tambahan (Angka Kembar)!`, 'info', current.id);
    return;
  }

  state.doublesCount = 0;
  state.rolledDoublesThisTurn = false;

  const total = state.players.length;
  let nextIdx = state.currentPlayerIndex;
  let wrapped = false;
  for (let i = 1; i <= total; i++) {
    const candidate = (state.currentPlayerIndex + i) % total;
    if (candidate <= state.currentPlayerIndex) wrapped = true;
    if (!state.players[candidate].bankrupt) {
      nextIdx = candidate;
      break;
    }
  }

  if (wrapped) {
    state.round += 1;
    if (state.settings.fastMode && state.round > state.settings.maxRounds) {
      const active = getActivePlayers(state);
      let best = active[0];
      let bestWorth = calculateNetWorth(state, best.id);
      for (const p of active.slice(1)) {
        const w = calculateNetWorth(state, p.id);
        if (w > bestWorth) {
          bestWorth = w;
          best = p;
        }
      }
      state.winnerId = best.id;
      state.phase = 'GAME_OVER';
      addLog(
        state,
        `Batas ${state.settings.maxRounds} ronde Fast Mode tercapai! ${best.name} menang dengan Net Worth ${formatRupiah(bestWorth)}!`,
        'money',
        best.id
      );
      return;
    }
  }

  state.currentPlayerIndex = nextIdx;
  state.turnCount += 1;
  state.phase = 'PRE_ROLL';
  const nextPlayer = getCurrentPlayer(state);
  addLog(state, `Giliran ${nextPlayer.name}.`, 'info', nextPlayer.id);
}

function returnJailFreeCardToDeck(state: GameState): void {
  if (state.chanceDeck.length < CHANCE_CARDS.length) {
    const missing = CHANCE_CARDS.find((c) => c.effect.kind === 'JAIL_FREE' && !state.chanceDeck.includes(c.id));
    if (missing) {
      state.chanceDeck.push(missing.id);
      return;
    }
  }
  const missingCc = COMMUNITY_CARDS.find((c) => c.effect.kind === 'JAIL_FREE' && !state.communityDeck.includes(c.id));
  if (missingCc) state.communityDeck.push(missingCc.id);
}

export function applyIntent(
  rawState: GameState,
  actorId: string,
  intent: PlayerIntent
): ReduceResult {
  const state = cloneState(rawState);

  if (state.phase === 'GAME_OVER') {
    return { state: rawState, error: 'Permainan sudah berakhir.' };
  }

  if (intent.type === 'START_GAME') {
    if (state.phase !== 'LOBBY') {
      return { state: rawState, error: 'Permainan sudah dimulai.' };
    }
    if (state.players.length < 2 || state.players.length > 4) {
      return { state: rawState, error: 'Jumlah pemain harus 2 hingga 4.' };
    }
    if (state.settings.fastMode) {
      dealFastModeProperties(state);
    }
    state.phase = 'PRE_ROLL';
    state.round = 1;
    state.turnCount = 1;
    addLog(state, `Permainan dimulai! Giliran ${getCurrentPlayer(state).name}.`, 'info', getCurrentPlayer(state).id);
    return { state };
  }

  if (state.phase === 'LOBBY') {
    return { state: rawState, error: 'Permainan belum dimulai.' };
  }

  const current = getCurrentPlayer(state);
  const actor = getPlayerById(state, actorId);
  if (!actor || actor.bankrupt) {
    return { state: rawState, error: 'Pemain tidak valid atau sudah bangkrut.' };
  }

  switch (intent.type) {
    case 'ROLL_DICE': {
      if (state.phase !== 'PRE_ROLL' || actor.id !== current.id) {
        return { state: rawState, error: 'Bukan fase lempar dadu untuk pemain ini.' };
      }
      const rolled = rollDicePair(state.rngState);
      state.rngState = rolled.nextState;
      state.lastDice = rolled.dice;
      const [d1, d2] = rolled.dice;
      const isDoubles = d1 === d2;
      const sum = d1 + d2;
      addLog(
        state,
        `${actor.name} melempar dadu: ${d1} + ${d2} = ${sum}${isDoubles ? ' (KEMBAR!)' : ''}.`,
        'info',
        actor.id
      );

      if (actor.inJail) {
        if (isDoubles) {
          actor.inJail = false;
          actor.jailTurns = 0;
          state.doublesCount = 0;
          state.rolledDoublesThisTurn = false; // Global rule: no extra turn when escaping jail via doubles
          addLog(state, `${actor.name} dapat angka kembar dan bebas dari Penjara!`, 'jail', actor.id);
          beginMoveTrace(state, actor.id, actor.position);
          movePlayerAndResolve(state, actor, sum, rolled.dice);
          return { state };
        }
        actor.jailTurns += 1;
        if (actor.jailTurns >= 3) {
          addLog(state, `Gagal ke-3 di Penjara — ${actor.name} wajib bayar denda ${formatRupiah(JAIL_FINE)}.`, 'jail', actor.id);
          actor.inJail = false;
          actor.jailTurns = 0;
          beginMoveTrace(state, actor.id, actor.position);
          chargeOrDebt(state, actor, 'BANK', JAIL_FINE, 'Denda Penjara ke-3', rolled.dice);
          return { state };
        }
        addLog(state, `${actor.name} belum beruntung, tetap di Penjara (${actor.jailTurns}/3).`, 'jail', actor.id);
        state.phase = 'TILE_ACTION';
        return { state };
      }

      if (isDoubles) {
        state.doublesCount += 1;
        if (state.doublesCount >= 3) {
          beginMoveTrace(state, actor.id, actor.position);
          sendPlayerToJail(state, actor, '3× angka kembar berturut-turut');
          state.phase = 'TILE_ACTION';
          return { state };
        }
        state.rolledDoublesThisTurn = true;
      } else {
        state.doublesCount = 0;
        state.rolledDoublesThisTurn = false;
      }

      beginMoveTrace(state, actor.id, actor.position);
      movePlayerAndResolve(state, actor, sum, rolled.dice);
      return { state };
    }

    case 'PAY_JAIL_FINE': {
      if (state.phase !== 'PRE_ROLL' || actor.id !== current.id || !actor.inJail) {
        return { state: rawState, error: 'Tidak bisa membayar denda penjara sekarang.' };
      }
      if (actor.cash < JAIL_FINE) {
        return { state: rawState, error: 'Uang tunai tidak cukup untuk membayar denda penjara.' };
      }
      actor.cash -= JAIL_FINE;
      actor.inJail = false;
      actor.jailTurns = 0;
      addLog(state, `${actor.name} membayar ${formatRupiah(JAIL_FINE)} dan keluar Penjara.`, 'jail', actor.id);
      return { state };
    }

    case 'USE_JAIL_CARD': {
      if (state.phase !== 'PRE_ROLL' || actor.id !== current.id || !actor.inJail) {
        return { state: rawState, error: 'Tidak bisa memakai Kartu Bebas Penjara sekarang.' };
      }
      if (actor.jailFreeCards < 1) {
        return { state: rawState, error: 'Tidak memiliki Kartu Bebas Penjara.' };
      }
      actor.jailFreeCards -= 1;
      actor.inJail = false;
      actor.jailTurns = 0;
      returnJailFreeCardToDeck(state);
      addLog(state, `${actor.name} menggunakan Kartu Bebas Penjara!`, 'jail', actor.id);
      return { state };
    }

    case 'BUY_PROPERTY': {
      if (
        state.phase !== 'TILE_ACTION' ||
        !state.pendingTileAction ||
        state.pendingTileAction.kind !== 'BUY_OR_AUCTION' ||
        state.pendingTileAction.playerId !== actor.id
      ) {
        return { state: rawState, error: 'Tidak ada properti untuk dibeli.' };
      }
      const tile = getTile(state.pendingTileAction.tileIndex);
      const price = tile.price ?? 0;
      const requestedHouses = tile.type === 'property' ? Math.max(0, Math.floor(intent.houses ?? 0)) : 0;
      const maxBuyHouses = getMaxInitialBuyHousesForPlayer(actor);

      if (requestedHouses > maxBuyHouses) {
        return {
          state: rawState,
          error:
            maxBuyHouses === 0
              ? 'Pembelian awal hanya untuk tanah kosong.'
              : maxBuyHouses === 2
              ? 'Putaran pertama maksimal beli 2 Rumah.'
              : 'Maksimal 3 Rumah saat membeli kota.',
        };
      }
      if (requestedHouses > state.housesRemaining) {
        return { state: rawState, error: 'Stok Rumah di Bank tidak mencukupi.' };
      }

      const houseTotal = requestedHouses * (tile.houseCost ?? 0);
      const totalCost = price + houseTotal;
      if (actor.cash < totalCost) {
        return { state: rawState, error: 'Uang tunai tidak cukup.' };
      }

      actor.cash -= totalCost;
      state.properties[tile.index].ownerId = actor.id;
      state.properties[tile.index].houses = requestedHouses;
      state.housesRemaining -= requestedHouses;
      state.pendingTileAction = null;

      const label =
        requestedHouses > 0 ? `${tile.name} + ${requestedHouses} Rumah` : tile.name;
      addLog(
        state,
        `${actor.name} membeli ${label} seharga ${formatRupiah(totalCost)}.`,
        'property',
        actor.id
      );
      return { state };
    }

    case 'DECLINE_PROPERTY': {
      if (
        state.phase !== 'TILE_ACTION' ||
        !state.pendingTileAction ||
        state.pendingTileAction.kind !== 'BUY_OR_AUCTION' ||
        state.pendingTileAction.playerId !== actor.id
      ) {
        return { state: rawState, error: 'Tidak ada penawaran properti yang bisa dilewati.' };
      }
      const tileIndex = state.pendingTileAction.tileIndex;
      state.pendingTileAction = null;
      addLog(state, `${actor.name} melewatkan pembelian ${getTile(tileIndex).name}.`, 'info', actor.id);
      return { state };
    }

    case 'SKIP_UPGRADE': {
      if (
        state.phase !== 'TILE_ACTION' ||
        !state.pendingTileAction ||
        state.pendingTileAction.kind !== 'UPGRADE_PROPERTY' ||
        state.pendingTileAction.playerId !== actor.id
      ) {
        return { state: rawState, error: 'Tidak ada pilihan bangun rumah yang aktif.' };
      }
      state.pendingTileAction = null;
      return { state };
    }

    case 'TAKEOVER_PROPERTY': {
      if (
        state.phase !== 'TILE_ACTION' ||
        !state.pendingTileAction ||
        state.pendingTileAction.kind !== 'TAKEOVER_PROPERTY' ||
        state.pendingTileAction.playerId !== actor.id
      ) {
        return { state: rawState, error: 'Tidak ada properti untuk diambil alih.' };
      }
      const tileIndex = state.pendingTileAction.tileIndex;
      const check = canTakeoverProperty(state, actor.id, tileIndex);
      if (!check.ok) {
        return { state: rawState, error: check.reason ?? 'Tidak bisa mengambil alih properti ini.' };
      }
      const prop = state.properties[tileIndex];
      const prevOwner = prop.ownerId ? getPlayerById(state, prop.ownerId) : undefined;
      const tile = getTile(tileIndex);

      actor.cash -= check.cost;
      if (prevOwner && !prevOwner.bankrupt) {
        prevOwner.cash += check.cost;
        recordPlayerPayment(
          state,
          actor.id,
          prevOwner.id,
          check.cost,
          `Ambil Alih ${tile.name}`,
          tileIndex,
          prop.houses > 0 ? `${prop.houses} Rumah` : 'Tanah'
        );
      }
      prop.ownerId = actor.id;
      state.pendingTileAction = null;
      const houseSuffix =
        prop.houses === 5
          ? ' (Hotel)'
          : prop.houses > 0
          ? ` beserta ${prop.houses} Rumah`
          : '';
      addLog(
        state,
        `${actor.name} mengambil alih ${tile.name}${houseSuffix} dari ${prevOwner?.name ?? 'lawan'} seharga ${formatRupiah(check.cost)}!`,
        'property',
        actor.id
      );
      return { state };
    }

    case 'SKIP_TAKEOVER': {
      if (
        state.phase !== 'TILE_ACTION' ||
        !state.pendingTileAction ||
        state.pendingTileAction.kind !== 'TAKEOVER_PROPERTY' ||
        state.pendingTileAction.playerId !== actor.id
      ) {
        return { state: rawState, error: 'Tidak ada pilihan ambil alih yang aktif.' };
      }
      state.pendingTileAction = null;
      return { state };
    }

    case 'PLACE_BID': {
      if (state.phase !== 'AUCTION' || !state.auction) {
        return { state: rawState, error: 'Tidak ada lelang aktif.' };
      }
      if (state.auction.activeBidderId !== actor.id) {
        return { state: rawState, error: 'Bukan giliranmu menawar.' };
      }
      const minBid = state.auction.currentBid === 0 ? 10 : state.auction.currentBid + 10;
      if (intent.amount < minBid) {
        return { state: rawState, error: `Tawaran minimal ${formatRupiah(minBid)}.` };
      }
      if (actor.cash < intent.amount) {
        return { state: rawState, error: 'Uang tunai tidak cukup untuk tawaran ini.' };
      }
      state.auction.currentBid = intent.amount;
      state.auction.highestBidderId = actor.id;
      addLog(
        state,
        `${actor.name} menawar ${formatRupiah(intent.amount)} untuk ${getTile(state.auction.tileIndex).name}.`,
        'property',
        actor.id
      );
      advanceAuctionBidder(state);
      return { state };
    }

    case 'PASS_AUCTION': {
      if (state.phase !== 'AUCTION' || !state.auction) {
        return { state: rawState, error: 'Tidak ada lelang aktif.' };
      }
      if (state.auction.activeBidderId !== actor.id) {
        return { state: rawState, error: 'Bukan giliranmu di lelang.' };
      }
      if (!state.auction.passedPlayerIds.includes(actor.id)) {
        state.auction.passedPlayerIds.push(actor.id);
      }
      addLog(state, `${actor.name} mundur dari lelang.`, 'info', actor.id);
      advanceAuctionBidder(state);
      return { state };
    }

    case 'BUILD_HOUSE': {
      if (
        state.phase !== 'TILE_ACTION' ||
        actor.id !== current.id ||
        !state.pendingTileAction ||
        state.pendingTileAction.kind !== 'UPGRADE_PROPERTY' ||
        state.pendingTileAction.playerId !== actor.id ||
        state.pendingTileAction.tileIndex !== intent.tileIndex
      ) {
        return {
          state: rawState,
          error: 'Bangun rumah hanya bisa dilakukan saat mendarat lagi di properti milikmu.',
        };
      }
      const check = canBuildHouse(state, actor.id, intent.tileIndex, intent.targetHouses);
      if (!check.ok || !check.target || !check.cost) {
        return { state: rawState, error: check.reason ?? 'Tidak bisa membangun di properti ini.' };
      }
      const tile = getTile(intent.tileIndex);
      const prop = state.properties[intent.tileIndex];
      actor.cash -= check.cost;
      if (check.target === 5) {
        state.housesRemaining += prop.houses;
        state.hotelsRemaining -= 1;
        prop.houses = 5;
        addLog(
          state,
          `${actor.name} membangun LANDMARK di ${tile.name}! (Kebal ambil alih)`,
          'property',
          actor.id
        );
      } else {
        const added = check.target - prop.houses;
        state.housesRemaining -= added;
        prop.houses = check.target;
        addLog(
          state,
          `${actor.name} meng-upgrade ${tile.name} menjadi ${prop.houses} Rumah.`,
          'property',
          actor.id
        );
      }
      state.pendingTileAction = null;
      return { state };
    }

    case 'SELL_HOUSE': {
      const allowedPhase =
        (state.phase === 'PRE_ROLL' || state.phase === 'TILE_ACTION') && actor.id === current.id ||
        (state.phase === 'DEBT_RESOLUTION' && state.pendingDebt?.debtorId === actor.id);
      if (!allowedPhase) {
        return { state: rawState, error: 'Tidak bisa menjual bangunan sekarang.' };
      }
      const check = canSellHouse(state, actor.id, intent.tileIndex);
      if (!check.ok) {
        return { state: rawState, error: check.reason };
      }
      const tile = getTile(intent.tileIndex);
      const houseCost = tile.houseCost!;
      const prop = state.properties[intent.tileIndex];

      if (check.sellsAllOnTile) {
        state.hotelsRemaining += 1;
        prop.houses = 0;
        const refundTotal = Math.floor((4 * houseCost) / 2);
        actor.cash += refundTotal;
        addLog(
          state,
          `${actor.name} melikuidasi Landmark di ${tile.name} senilai ${formatRupiah(refundTotal)}.`,
          'money',
          actor.id
        );
      } else if (prop.houses === 5) {
        prop.houses = 3;
        state.hotelsRemaining += 1;
        state.housesRemaining -= 3;
        const refund = Math.floor(houseCost / 2);
        actor.cash += refund;
        addLog(state, `${actor.name} menjual Landmark di ${tile.name} (+${formatRupiah(refund)}).`, 'money', actor.id);
      } else {
        prop.houses -= 1;
        state.housesRemaining += 1;
        const refund = Math.floor(houseCost / 2);
        actor.cash += refund;
        addLog(state, `${actor.name} menjual 1 Rumah di ${tile.name} (+${formatRupiah(refund)}).`, 'money', actor.id);
      }
      return { state };
    }

    case 'MORTGAGE_PROPERTY': {
      const allowedPhase =
        ((state.phase === 'PRE_ROLL' || state.phase === 'TILE_ACTION') && actor.id === current.id) ||
        (state.phase === 'DEBT_RESOLUTION' && state.pendingDebt?.debtorId === actor.id);
      if (!allowedPhase) {
        return { state: rawState, error: 'Tidak bisa menggadaikan properti sekarang.' };
      }
      const check = canMortgageProperty(state, actor.id, intent.tileIndex);
      if (!check.ok) {
        return { state: rawState, error: check.reason };
      }
      const val = getMortgageValue(intent.tileIndex);
      state.properties[intent.tileIndex].mortgaged = true;
      actor.cash += val;
      addLog(
        state,
        `${actor.name} menggadaikan ${getTile(intent.tileIndex).name} (+${formatRupiah(val)}).`,
        'money',
        actor.id
      );
      return { state };
    }

    case 'UNMORTGAGE_PROPERTY': {
      if (
        (state.phase !== 'PRE_ROLL' && state.phase !== 'TILE_ACTION') ||
        actor.id !== current.id
      ) {
        return { state: rawState, error: 'Hanya bisa menebus gadai pada giliranmu.' };
      }
      const check = canUnmortgageProperty(state, actor.id, intent.tileIndex);
      if (!check.ok) {
        return { state: rawState, error: check.reason };
      }
      actor.cash -= check.cost;
      state.properties[intent.tileIndex].mortgaged = false;
      addLog(
        state,
        `${actor.name} menebus ${getTile(intent.tileIndex).name} (${formatRupiah(check.cost)}).`,
        'property',
        actor.id
      );
      return { state };
    }

    case 'PROPOSE_TRADE': {
      if (
        (state.phase !== 'PRE_ROLL' && state.phase !== 'TILE_ACTION') ||
        actor.id !== current.id ||
        state.pendingTileAction !== null
      ) {
        return { state: rawState, error: 'Selesaikan aksi petak terlebih dahulu sebelum Trade.' };
      }
      const target = getPlayerById(state, intent.offer.toPlayerId);
      if (!target || target.bankrupt || target.id === actor.id) {
        return { state: rawState, error: 'Target pemain Trade tidak valid.' };
      }
      const offer = intent.offer;
      if (
        offer.offerCash < 0 ||
        offer.requestCash < 0 ||
        actor.cash < offer.offerCash ||
        target.cash < offer.requestCash ||
        actor.jailFreeCards < offer.offerJailCards ||
        target.jailFreeCards < offer.requestJailCards
      ) {
        return { state: rawState, error: 'Saldo atau kartu bebas penjara tidak mencukupi.' };
      }
      for (const idx of offer.offerTiles) {
        if (!isTileTradeable(state, actor.id, idx)) {
          return { state: rawState, error: `${getTile(idx).name} tidak bisa diperdagangkan.` };
        }
      }
      for (const idx of offer.requestTiles) {
        if (!isTileTradeable(state, target.id, idx)) {
          return { state: rawState, error: `${getTile(idx).name} milik lawan tidak bisa diperdagangkan.` };
        }
      }
      // Validate 10% mortgage transfer fee affordability
      const feeForTarget = offer.offerTiles
        .filter((idx) => state.properties[idx].mortgaged)
        .reduce((acc, idx) => acc + getMortgageTransferFee(idx), 0);
      const feeForActor = offer.requestTiles
        .filter((idx) => state.properties[idx].mortgaged)
        .reduce((acc, idx) => acc + getMortgageTransferFee(idx), 0);
      if (actor.cash - offer.offerCash + offer.requestCash < feeForActor) {
        return { state: rawState, error: 'Uang tidak cukup untuk biaya bunga 10% properti tergadai.' };
      }
      if (target.cash - offer.requestCash + offer.offerCash < feeForTarget) {
        return { state: rawState, error: 'Uang lawan tidak cukup untuk biaya bunga 10% properti tergadai.' };
      }

      state.pendingTrade = {
        id: `tr_${state.turnCount}_${state.nextLogId}`,
        fromPlayerId: actor.id,
        ...offer,
        returnPhase: state.phase === 'TILE_ACTION' ? 'TILE_ACTION' : 'PRE_ROLL',
      };
      state.phase = 'TRADE_OFFER';
      addLog(state, `${actor.name} menawarkan Trade kepada ${target.name}.`, 'info', actor.id);
      return { state };
    }

    case 'ACCEPT_TRADE': {
      if (state.phase !== 'TRADE_OFFER' || !state.pendingTrade) {
        return { state: rawState, error: 'Tidak ada penawaran Trade.' };
      }
      const tr = state.pendingTrade;
      if (actor.id !== tr.toPlayerId) {
        return { state: rawState, error: 'Hanya penerima Trade yang dapat menyetujui.' };
      }
      const fromPlayer = getPlayerById(state, tr.fromPlayerId);
      if (!fromPlayer || fromPlayer.bankrupt) {
        state.pendingTrade = null;
        state.phase = tr.returnPhase ?? 'PRE_ROLL';
        return { state };
      }

      fromPlayer.cash = fromPlayer.cash - tr.offerCash + tr.requestCash;
      actor.cash = actor.cash - tr.requestCash + tr.offerCash;
      fromPlayer.jailFreeCards = fromPlayer.jailFreeCards - tr.offerJailCards + tr.requestJailCards;
      actor.jailFreeCards = actor.jailFreeCards - tr.requestJailCards + tr.offerJailCards;

      for (const idx of tr.offerTiles) {
        state.properties[idx].ownerId = actor.id;
        if (state.properties[idx].mortgaged) {
          actor.cash -= getMortgageTransferFee(idx);
        }
      }
      for (const idx of tr.requestTiles) {
        state.properties[idx].ownerId = fromPlayer.id;
        if (state.properties[idx].mortgaged) {
          fromPlayer.cash -= getMortgageTransferFee(idx);
        }
      }

      state.pendingTrade = null;
      state.phase = tr.returnPhase ?? 'PRE_ROLL';
      addLog(state, `${actor.name} menerima Trade dari ${fromPlayer.name}!`, 'property', actor.id);
      return { state };
    }

    case 'REJECT_TRADE': {
      if (state.phase !== 'TRADE_OFFER' || !state.pendingTrade) {
        return { state: rawState, error: 'Tidak ada penawaran Trade.' };
      }
      if (actor.id !== state.pendingTrade.toPlayerId && actor.id !== state.pendingTrade.fromPlayerId) {
        return { state: rawState, error: 'Tidak berhak menolak Trade ini.' };
      }
      const returnPhase = state.pendingTrade.returnPhase ?? 'PRE_ROLL';
      addLog(state, `Trade dengan ${actor.name} ditolak.`, 'info', actor.id);
      state.pendingTrade = null;
      state.phase = returnPhase;
      return { state };
    }

    case 'PAY_DEBT': {
      if (state.phase !== 'DEBT_RESOLUTION' || !state.pendingDebt) {
        return { state: rawState, error: 'Tidak ada tagihan yang perlu dilunasi.' };
      }
      if (state.pendingDebt.debtorId !== actor.id) {
        return { state: rawState, error: 'Bukan tagihan milikmu.' };
      }
      if (actor.cash < state.pendingDebt.amount) {
        return { state: rawState, error: 'Dana belum cukup untuk melunasi utang. Jual bangunan atau gadai properti.' };
      }
      const debt = state.pendingDebt;
      state.pendingDebt = null;
      state.phase = 'TILE_ACTION';
      actor.cash -= debt.amount;
      if (debt.creditorId !== 'BANK') {
        const creditor = getPlayerById(state, debt.creditorId);
        if (creditor && !creditor.bankrupt) {
          creditor.cash += debt.amount;
          recordPlayerPayment(state, actor.id, creditor.id, debt.amount, debt.reason);
        }
      }
      addLog(state, `${actor.name} berhasil melunasi utang ${formatRupiah(debt.amount)}.`, 'money', actor.id);
      if (debt.afterPayMoveDice) {
        beginMoveTrace(state, actor.id, actor.position);
        movePlayerAndResolve(
          state,
          actor,
          debt.afterPayMoveDice[0] + debt.afterPayMoveDice[1],
          debt.afterPayMoveDice
        );
      } else {
        state.phase = 'TILE_ACTION';
      }
      return { state };
    }

    case 'DECLARE_BANKRUPTCY': {
      if (state.phase !== 'DEBT_RESOLUTION' || !state.pendingDebt) {
        return { state: rawState, error: 'Hanya bisa bangkrut saat gagal melunasi tagihan.' };
      }
      if (state.pendingDebt.debtorId !== actor.id) {
        return { state: rawState, error: 'Bukan tagihan milikmu.' };
      }
      const debt = state.pendingDebt;
      state.pendingDebt = null;

      // Liquidate all buildings at 50% back to bank
      for (const [idxStr, prop] of Object.entries(state.properties)) {
        if (prop.ownerId !== actor.id || prop.houses === 0) continue;
        const tile = getTile(Number(idxStr));
        const houseCost = tile.houseCost ?? 0;
        if (prop.houses === 5) {
          state.hotelsRemaining += 1;
          actor.cash += Math.floor((4 * houseCost) / 2);
        } else {
          state.housesRemaining += prop.houses;
          actor.cash += Math.floor((prop.houses * houseCost) / 2);
        }
        prop.houses = 0;
      }

      actor.bankrupt = true;
      state.rolledDoublesThisTurn = false;
      state.doublesCount = 0;

      if (debt.creditorId !== 'BANK') {
        const creditor = getPlayerById(state, debt.creditorId);
        if (creditor && !creditor.bankrupt) {
          creditor.cash += Math.max(0, actor.cash);
          creditor.jailFreeCards += actor.jailFreeCards;
          for (const [idxStr, prop] of Object.entries(state.properties)) {
            if (prop.ownerId === actor.id) {
              prop.ownerId = creditor.id;
              if (prop.mortgaged) {
                const fee = getMortgageTransferFee(Number(idxStr));
                if (creditor.cash >= fee) creditor.cash -= fee;
              }
            }
          }
          addLog(
            state,
            `${actor.name} BANGKRUT! Seluruh aset diserahkan kepada ${creditor.name}.`,
            'alert',
            actor.id
          );
        }
      } else {
        // Bankrupt to Bank: return properties directly to Bank (no auction)
        for (const prop of Object.values(state.properties)) {
          if (prop.ownerId === actor.id) {
            prop.ownerId = null;
            prop.mortgaged = false;
            prop.houses = 0;
          }
        }
        for (let i = 0; i < actor.jailFreeCards; i++) {
          returnJailFreeCardToDeck(state);
        }
        addLog(state, `${actor.name} BANGKRUT ke Bank!`, 'alert', actor.id);
      }

      actor.cash = 0;
      actor.jailFreeCards = 0;
      if (!checkGameOverByLastSurvivor(state)) {
        finalizeTurnAdvance(state);
      }
      return { state };
    }

    case 'DISMISS_CARD': {
      if (actor.id !== current.id) {
        return { state: rawState, error: 'Bukan giliranmu.' };
      }
      state.lastCard = null;
      return { state };
    }

    case 'END_TURN': {
      if (state.phase !== 'TILE_ACTION' || actor.id !== current.id) {
        return { state: rawState, error: 'Belum bisa mengakhiri giliran.' };
      }
      if (state.pendingTileAction) {
        return { state: rawState, error: 'Selesaikan pilihan properti terlebih dahulu.' };
      }
      finalizeTurnAdvance(state);
      return { state };
    }
  }
}

export { BOARD_TILES };
