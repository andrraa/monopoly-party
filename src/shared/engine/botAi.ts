import {
  COLOR_GROUP_TILES,
  JAIL_FINE,
  OWNABLE_TILES,
  getTile,
} from '../data/boardIndonesia';
import type { BotDifficulty, GameState, PlayerIntent, PlayerState } from '../types/game';
import {
  calculateLiquidatableValue,
  canBuildHouse,
  canMortgageProperty,
  canSellHouse,
  canTakeoverProperty,
  canUnmortgageProperty,
  getAllowedUpgradeTargets,
  getCurrentPlayer,
  getMaxInitialBuyHousesForPlayer,
  getMaxRegularHousesForPlayer,
  getPlayerById,
  getPlayerProperties,
  ownsColorGroup,
} from './rules';

function getSafetyBuffer(state: GameState, bot: PlayerState, difficulty: BotDifficulty): number {
  let maxEnemyRent = 0;
  for (const [idxStr, prop] of Object.entries(state.properties)) {
    if (!prop.ownerId || prop.ownerId === bot.id || prop.mortgaged) continue;
    const tile = getTile(Number(idxStr));
    if (tile.rent && prop.houses > 0) {
      maxEnemyRent = Math.max(maxEnemyRent, tile.rent[prop.houses]);
    } else if (tile.rent) {
      maxEnemyRent = Math.max(maxEnemyRent, tile.rent[0]);
    }
  }
  if (difficulty === 'santai') return Math.min(180, Math.max(60, maxEnemyRent * 0.4));
  if (difficulty === 'pintar') return Math.min(350, Math.max(120, maxEnemyRent * 0.7));
  return Math.min(450, Math.max(150, maxEnemyRent * 0.85));
}

function wouldCompleteMonopoly(state: GameState, playerId: string, tileIndex: number): boolean {
  const tile = getTile(tileIndex);
  if (!tile.group) return false;
  const groupTiles = COLOR_GROUP_TILES[tile.group];
  return groupTiles.every(
    (idx) => idx === tileIndex || state.properties[idx]?.ownerId === playerId
  );
}

function wouldBlockEnemyMonopoly(state: GameState, botId: string, tileIndex: number): boolean {
  const tile = getTile(tileIndex);
  if (!tile.group) return false;
  const groupTiles = COLOR_GROUP_TILES[tile.group];
  const enemyOwners = new Set(
    groupTiles
      .filter((idx) => idx !== tileIndex)
      .map((idx) => state.properties[idx]?.ownerId)
      .filter((id): id is string => Boolean(id && id !== botId))
  );
  if (enemyOwners.size !== 1) return false;
  const [onlyEnemy] = [...enemyOwners];
  return groupTiles.every(
    (idx) => idx === tileIndex || state.properties[idx]?.ownerId === onlyEnemy
  );
}

function findUnmortgageCandidate(state: GameState, bot: PlayerState, difficulty: BotDifficulty): number | null {
  const buffer = getSafetyBuffer(state, bot, difficulty);
  const owned = getPlayerProperties(state, bot.id);
  for (const idx of owned) {
    const check = canUnmortgageProperty(state, bot.id, idx);
    if (!check.ok) continue;
    if (bot.cash - check.cost >= buffer) {
      return idx;
    }
  }
  return null;
}

function evaluateTradeOffer(state: GameState, bot: PlayerState, difficulty: BotDifficulty): boolean {
  const tr = state.pendingTrade;
  if (!tr || tr.toPlayerId !== bot.id) return false;

  let gainValue = tr.offerCash + tr.offerJailCards * 40;
  let lossValue = tr.requestCash + tr.requestJailCards * 40;

  for (const idx of tr.offerTiles) {
    const tile = getTile(idx);
    const price = tile.price ?? 0;
    const baseVal = state.properties[idx].mortgaged ? price * 0.45 : price;
    gainValue += wouldCompleteMonopoly(state, bot.id, idx) ? baseVal * 2.2 : baseVal;
  }

  for (const idx of tr.requestTiles) {
    const tile = getTile(idx);
    const price = tile.price ?? 0;
    const baseVal = state.properties[idx].mortgaged ? price * 0.45 : price;
    // Penalize giving away a tile that completes an enemy's monopoly
    const givesEnemyMonopoly = wouldCompleteMonopoly(state, tr.fromPlayerId, idx);
    lossValue += givesEnemyMonopoly ? baseVal * 2.4 : baseVal;
  }

  const ratio = difficulty === 'taipan' ? 1.15 : difficulty === 'pintar' ? 1.05 : 0.9;
  return gainValue >= lossValue * ratio;
}

function chooseDebtIntent(state: GameState, bot: PlayerState): PlayerIntent {
  const debt = state.pendingDebt!;
  if (bot.cash >= debt.amount) {
    return { type: 'PAY_DEBT' };
  }

  // If total liquidatable assets still cannot cover the debt, declare bankruptcy immediately
  if (calculateLiquidatableValue(state, bot.id) < debt.amount) {
    return { type: 'DECLARE_BANKRUPTCY' };
  }

  const owned = getPlayerProperties(state, bot.id);

  // 1. Mortgage non-monopoly unimproved tiles first
  for (const idx of owned) {
    const tile = getTile(idx);
    const isMonopoly = tile.group ? ownsColorGroup(state, bot.id, tile.group) : false;
    if (!isMonopoly && canMortgageProperty(state, bot.id, idx).ok) {
      return { type: 'MORTGAGE_PROPERTY', tileIndex: idx };
    }
  }

  // 2. Sell houses evenly from highest-house properties
  const withHouses = [...owned]
    .filter((idx) => state.properties[idx].houses > 0)
    .sort((a, b) => state.properties[b].houses - state.properties[a].houses);
  for (const idx of withHouses) {
    if (canSellHouse(state, bot.id, idx).ok) {
      return { type: 'SELL_HOUSE', tileIndex: idx };
    }
  }

  // 3. Mortgage remaining tiles (including monopolies once buildings are sold)
  for (const idx of owned) {
    if (canMortgageProperty(state, bot.id, idx).ok) {
      return { type: 'MORTGAGE_PROPERTY', tileIndex: idx };
    }
  }

  return { type: 'DECLARE_BANKRUPTCY' };
}

export function chooseBotIntent(state: GameState, botId: string): PlayerIntent | null {
  if (state.phase === 'LOBBY' || state.phase === 'GAME_OVER') return null;

  const bot = getPlayerById(state, botId);
  if (!bot || bot.bankrupt) return null;
  const difficulty: BotDifficulty = bot.botDifficulty ?? 'pintar';

  if (state.phase === 'TRADE_OFFER') {
    if (state.pendingTrade?.toPlayerId !== bot.id) return null;
    return evaluateTradeOffer(state, bot, difficulty)
      ? { type: 'ACCEPT_TRADE' }
      : { type: 'REJECT_TRADE' };
  }

  if (state.phase === 'DEBT_RESOLUTION') {
    if (state.pendingDebt?.debtorId !== bot.id) return null;
    return chooseDebtIntent(state, bot);
  }

  if (state.phase === 'AUCTION') {
    const auction = state.auction;
    if (!auction || auction.activeBidderId !== bot.id) return null;
    const tile = getTile(auction.tileIndex);
    const price = tile.price ?? 100;
    const minBid = auction.currentBid === 0 ? 10 : auction.currentBid + 10;

    let maxWilling = price * (difficulty === 'santai' ? 0.8 : difficulty === 'pintar' ? 1.0 : 1.15);
    if (wouldCompleteMonopoly(state, bot.id, auction.tileIndex)) {
      maxWilling *= 1.45;
    } else if (difficulty !== 'santai' && wouldBlockEnemyMonopoly(state, bot.id, auction.tileIndex)) {
      maxWilling *= 1.25;
    }

    const buffer = difficulty === 'taipan' ? 50 : 80;
    const maxAffordable = Math.max(0, bot.cash - buffer);
    const cap = Math.min(maxWilling, maxAffordable);

    if (minBid <= cap && bot.cash >= minBid) {
      return { type: 'PLACE_BID', amount: minBid };
    }
    return { type: 'PASS_AUCTION' };
  }

  const current = getCurrentPlayer(state);
  if (current.id !== bot.id) return null;

  if (state.phase === 'PRE_ROLL') {
    // Manage Jail before rolling
    if (bot.inJail) {
      const unownedCount = OWNABLE_TILES.filter((idx) => !state.properties[idx].ownerId).length;
      const lateGame = unownedCount <= 4;
      // Early game: leave jail fast to buy properties; late game: stay inside to avoid rent!
      if (!lateGame || difficulty === 'santai') {
        if (bot.jailFreeCards > 0) return { type: 'USE_JAIL_CARD' };
        if (bot.cash >= JAIL_FINE + 150) return { type: 'PAY_JAIL_FINE' };
      }
      return { type: 'ROLL_DICE' };
    }

    // Unmortgage before rolling if cash is healthy
    const unmortgageIdx = findUnmortgageCandidate(state, bot, difficulty);
    if (unmortgageIdx !== null) {
      return { type: 'UNMORTGAGE_PROPERTY', tileIndex: unmortgageIdx };
    }

    return { type: 'ROLL_DICE' };
  }

  if (state.phase === 'TILE_ACTION') {
    if (state.pendingTileAction && state.pendingTileAction.playerId === bot.id) {
      const tile = getTile(state.pendingTileAction.tileIndex);
      const buffer = getSafetyBuffer(state, bot, difficulty);

      if (state.pendingTileAction.kind === 'UPGRADE_PROPERTY') {
        const targets = getAllowedUpgradeTargets(state, bot.id, tile.index);
        if (targets.length > 0 && tile.houseCost) {
          // Always prioritize Landmark if affordable with a modest reserve
          if (targets.includes(5) && bot.cash - tile.houseCost >= buffer * 0.35) {
            return { type: 'BUILD_HOUSE', tileIndex: tile.index, targetHouses: 5 };
          }
          const maxDesired = difficulty === 'santai' ? 2 : 3;
          const prop = state.properties[tile.index];
          for (let i = targets.length - 1; i >= 0; i--) {
            const target = targets[i];
            if (target > maxDesired) continue;
            const cost = (target - prop.houses) * tile.houseCost;
            if (bot.cash - cost >= buffer * 0.5 && canBuildHouse(state, bot.id, tile.index, target).ok) {
              return { type: 'BUILD_HOUSE', tileIndex: tile.index, targetHouses: target };
            }
          }
        }
        return { type: 'SKIP_UPGRADE' };
      }

      if (state.pendingTileAction.kind === 'TAKEOVER_PROPERTY') {
        const check = canTakeoverProperty(state, bot.id, tile.index);
        if (check.ok) {
          const completes = wouldCompleteMonopoly(state, bot.id, tile.index);
          const minReserve = completes || difficulty === 'taipan' ? buffer * 0.45 : buffer * 0.85;
          if (bot.cash - check.cost >= minReserve) {
            return { type: 'TAKEOVER_PROPERTY' };
          }
        }
        return { type: 'SKIP_TAKEOVER' };
      }

      const price = tile.price ?? 0;
      const completes = wouldCompleteMonopoly(state, bot.id, tile.index);
      const blocks = wouldBlockEnemyMonopoly(state, bot.id, tile.index);

      const shouldBuy =
        bot.cash >= price &&
        (completes ||
          blocks ||
          bot.cash - price >= buffer * 0.5 ||
          (difficulty === 'santai' && bot.cash >= price));

      if (!shouldBuy) {
        return { type: 'DECLINE_PROPERTY' };
      }

      // LGR-style: optionally bundle 1..maxBuyHouses houses on initial purchase
      let houses = 0;
      if (tile.type === 'property' && tile.houseCost) {
        const maxBuy = Math.min(getMaxInitialBuyHousesForPlayer(bot), state.housesRemaining);
        const cap = difficulty === 'santai' ? Math.min(1, maxBuy) : maxBuy;
        for (let h = cap; h >= 1; h--) {
          const totalCost = price + h * tile.houseCost;
          if (bot.cash - totalCost >= buffer * 0.65) {
            houses = h;
            break;
          }
        }
      }
      return { type: 'BUY_PROPERTY', houses };
    }

    return { type: 'END_TURN' };
  }

  return null;
}
