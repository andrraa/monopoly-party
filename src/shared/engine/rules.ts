import {
  BOARD_TILES,
  COLOR_GROUP_TILES,
  TRANSPORT_TILES,
  UTILITY_TILES,
  getTile,
} from '../data/boardIndonesia';
import type { ColorGroup, GameState, PlayerState, PropertyState } from '../types/game';

export function getActivePlayers(state: GameState): PlayerState[] {
  return state.players.filter((p) => !p.bankrupt);
}

export function getCurrentPlayer(state: GameState): PlayerState {
  return state.players[state.currentPlayerIndex];
}

export function getPlayerById(state: GameState, playerId: string): PlayerState | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getPlayerProperties(state: GameState, playerId: string): number[] {
  return Object.entries(state.properties)
    .filter(([, prop]) => prop.ownerId === playerId)
    .map(([idx]) => Number(idx))
    .sort((a, b) => a - b);
}

export function ownsColorGroup(state: GameState, playerId: string, group: ColorGroup): boolean {
  const tiles = COLOR_GROUP_TILES[group];
  return tiles.every((idx) => state.properties[idx]?.ownerId === playerId);
}

export function groupHasMortgagedTile(state: GameState, group: ColorGroup): boolean {
  return COLOR_GROUP_TILES[group].some((idx) => state.properties[idx]?.mortgaged);
}

export function groupHasAnyBuildings(state: GameState, group: ColorGroup): boolean {
  return COLOR_GROUP_TILES[group].some((idx) => (state.properties[idx]?.houses ?? 0) > 0);
}

export function getGroupHouseRange(
  state: GameState,
  group: ColorGroup
): { min: number; max: number } {
  const counts = COLOR_GROUP_TILES[group].map((idx) => state.properties[idx]?.houses ?? 0);
  return { min: Math.min(...counts), max: Math.max(...counts) };
}

/**
 * Central rule switches for non-classic Monopoly Party mechanics.
 * Flipping a flag cleanly turns the rule off without deleting engine code.
 */
export const GAME_RULE_FLAGS = {
  /** Allow bundling 1–3 houses immediately on initial city purchase. */
  enableInitialHouseBundle: true,
  /** Allow taking over an opponent's non-landmark city for 2x land + house value. */
  enableTakeover: true,
  /** Trigger an auction when a player declines an unowned property (false = skip without auction). */
  enableDeclineAuction: false,
} as const;

export function isLandmark(prop: PropertyState | undefined): boolean {
  return (prop?.houses ?? 0) >= 5;
}

export function getMaxRegularHousesForPlayer(player: PlayerState): number {
  return (player.laps ?? 0) >= 1 ? 3 : 2;
}

export function getMaxInitialBuyHousesForPlayer(player: PlayerState): number {
  if (!GAME_RULE_FLAGS.enableInitialHouseBundle) return 0;
  return getMaxRegularHousesForPlayer(player);
}

export function getTakeoverCost(state: GameState, tileIndex: number): number {
  const tile = getTile(tileIndex);
  const prop = state.properties[tileIndex];
  if (!tile.price || !prop) return 0;
  const houseInvest = Math.min(prop.houses, 3) * (tile.houseCost ?? 0);
  return (tile.price + houseInvest) * 2;
}

export function canTakeoverProperty(
  state: GameState,
  playerId: string,
  tileIndex: number
): { ok: boolean; cost: number; reason?: string } {
  if (!GAME_RULE_FLAGS.enableTakeover) {
    return { ok: false, cost: 0, reason: 'Aturan Ambil Alih sedang dimatikan.' };
  }
  const tile = getTile(tileIndex);
  const prop = state.properties[tileIndex];
  const player = getPlayerById(state, playerId);
  const cost = getTakeoverCost(state, tileIndex);

  if (tile.type !== 'property' || !tile.price) {
    return { ok: false, cost: 0, reason: 'Hanya kota properti yang bisa diambil alih.' };
  }
  if (!prop || !prop.ownerId || prop.ownerId === playerId) {
    return { ok: false, cost: 0, reason: 'Bukan properti milik lawan.' };
  }
  if (prop.mortgaged) {
    return { ok: false, cost: 0, reason: 'Properti sedang digadai.' };
  }
  if (isLandmark(prop)) {
    return { ok: false, cost: 0, reason: 'Landmark tidak bisa diambil alih.' };
  }
  if (!player || player.bankrupt || player.cash < cost) {
    return { ok: false, cost, reason: 'Uang tunai tidak cukup untuk ambil alih.' };
  }
  return { ok: true, cost };
}

export function getAllowedUpgradeTargets(
  state: GameState,
  playerId: string,
  tileIndex: number
): number[] {
  const tile = getTile(tileIndex);
  const prop = state.properties[tileIndex];
  const player = getPlayerById(state, playerId);
  if (
    tile.type !== 'property' ||
    !tile.houseCost ||
    !prop ||
    !player ||
    player.bankrupt ||
    prop.ownerId !== playerId ||
    prop.mortgaged ||
    prop.houses >= 5
  ) {
    return [];
  }

  // Revisit on a 3-house city unlocks Landmark (5)
  if (prop.houses === 3) {
    if (state.hotelsRemaining >= 1 && player.cash >= tile.houseCost) {
      return [5];
    }
    return [];
  }

  const maxRegular = getMaxRegularHousesForPlayer(player);
  const targets: number[] = [];
  for (let target = prop.houses + 1; target <= maxRegular; target++) {
    const needed = target - prop.houses;
    if (needed <= state.housesRemaining && player.cash >= needed * tile.houseCost) {
      targets.push(target);
    }
  }
  return targets;
}

export function canBuildHouse(
  state: GameState,
  playerId: string,
  tileIndex: number,
  targetHouses?: number
): { ok: boolean; target?: number; cost?: number; reason?: string } {
  const tile = getTile(tileIndex);
  if (tile.type !== 'property' || !tile.group || !tile.houseCost) {
    return { ok: false, reason: 'Bukan petak properti bangunan.' };
  }
  const prop: PropertyState | undefined = state.properties[tileIndex];
  const player = getPlayerById(state, playerId);
  if (!prop || !player || player.bankrupt || prop.ownerId !== playerId) {
    return { ok: false, reason: 'Kamu tidak memiliki properti ini.' };
  }
  if (prop.mortgaged) {
    return { ok: false, reason: 'Tebus gadai properti ini terlebih dahulu.' };
  }
  if (prop.houses >= 5) {
    return { ok: false, reason: 'Sudah menjadi Landmark maksimal.' };
  }

  const desired = targetHouses ?? (prop.houses === 3 ? 5 : prop.houses + 1);
  if (desired === 5) {
    if (prop.houses !== 3) {
      return { ok: false, reason: 'Bangun 3 Rumah dulu lalu kunjungi lagi untuk Landmark.' };
    }
    if (state.hotelsRemaining < 1) {
      return { ok: false, reason: 'Stok Landmark di Bank habis.' };
    }
    if (player.cash < tile.houseCost) {
      return { ok: false, reason: 'Uang tunai tidak cukup.' };
    }
    return { ok: true, target: 5, cost: tile.houseCost };
  }

  const maxRegular = getMaxRegularHousesForPlayer(player);
  if (desired <= prop.houses || desired > maxRegular) {
    return {
      ok: false,
      reason:
        maxRegular === 2
          ? 'Putaran pertama maksimal 2 Rumah (lewati MULAI untuk Rumah ke-3).'
          : 'Maksimal 3 Rumah sebelum membangun Landmark saat kunjungan berikutnya.',
    };
  }
  const needed = desired - prop.houses;
  if (state.housesRemaining < needed) {
    return { ok: false, reason: 'Stok Rumah di Bank habis (maks 32).' };
  }
  const cost = needed * tile.houseCost;
  if (player.cash < cost) {
    return { ok: false, reason: 'Uang tunai tidak cukup.' };
  }
  return { ok: true, target: desired, cost };
}

export function canSellHouse(
  state: GameState,
  playerId: string,
  tileIndex: number
): { ok: boolean; sellsAllOnTile?: boolean; reason?: string } {
  const tile = getTile(tileIndex);
  if (tile.type !== 'property' || !tile.group || !tile.houseCost) {
    return { ok: false, reason: 'Bukan petak properti bangunan.' };
  }
  const prop = state.properties[tileIndex];
  const player = getPlayerById(state, playerId);
  if (!prop || !player || player.bankrupt || prop.ownerId !== playerId) {
    return { ok: false, reason: 'Kamu tidak memiliki properti ini.' };
  }
  if (prop.houses <= 0) {
    return { ok: false, reason: 'Tidak ada bangunan untuk dijual.' };
  }
  if (prop.houses === 5 && state.housesRemaining < 3) {
    return { ok: true, sellsAllOnTile: true };
  }
  return { ok: true, sellsAllOnTile: false };
}

export function getMortgageValue(tileIndex: number): number {
  const tile = getTile(tileIndex);
  return Math.floor((tile.price ?? 0) / 2);
}

export function getUnmortgageCost(tileIndex: number): number {
  const mortgageVal = getMortgageValue(tileIndex);
  return mortgageVal + Math.ceil(mortgageVal / 10);
}

export function getMortgageTransferFee(tileIndex: number): number {
  const mortgageVal = getMortgageValue(tileIndex);
  return Math.ceil(mortgageVal / 10);
}

export function canMortgageProperty(
  state: GameState,
  playerId: string,
  tileIndex: number
): { ok: boolean; reason?: string } {
  const prop = state.properties[tileIndex];
  if (!prop || prop.ownerId !== playerId) {
    return { ok: false, reason: 'Kamu tidak memiliki properti ini.' };
  }
  if (prop.mortgaged) {
    return { ok: false, reason: 'Properti sudah digadaikan.' };
  }
  if (prop.houses > 0) {
    return { ok: false, reason: 'Jual semua bangunan di properti ini sebelum menggadai.' };
  }
  return { ok: true };
}

export function canUnmortgageProperty(
  state: GameState,
  playerId: string,
  tileIndex: number
): { ok: boolean; cost: number; reason?: string } {
  const prop = state.properties[tileIndex];
  const player = getPlayerById(state, playerId);
  const cost = getUnmortgageCost(tileIndex);
  if (!prop || !player || prop.ownerId !== playerId) {
    return { ok: false, cost, reason: 'Kamu tidak memiliki properti ini.' };
  }
  if (!prop.mortgaged) {
    return { ok: false, cost, reason: 'Properti tidak sedang digadaikan.' };
  }
  if (player.cash < cost) {
    return { ok: false, cost, reason: 'Uang tunai tidak cukup untuk menebus.' };
  }
  return { ok: true, cost };
}

export function calculateRent(state: GameState, tileIndex: number, diceTotal: number): number {
  const tile = getTile(tileIndex);
  const prop = state.properties[tileIndex];
  if (!prop || !prop.ownerId || prop.mortgaged) {
    return 0;
  }
  const owner = getPlayerById(state, prop.ownerId);
  if (!owner || owner.bankrupt) {
    return 0;
  }

  if (tile.type === 'property' && tile.rent && tile.group) {
    if (prop.houses > 0) {
      return tile.rent[prop.houses];
    }
    const base = tile.rent[0];
    return ownsColorGroup(state, prop.ownerId, tile.group) ? base * 2 : base;
  }

  if (tile.type === 'transport') {
    const ownedCount = TRANSPORT_TILES.filter(
      (idx) => state.properties[idx]?.ownerId === prop.ownerId
    ).length;
    const base = 25 * Math.pow(2, Math.max(0, ownedCount - 1));
    return base * (state.rentMultiplierOverride ?? 1);
  }

  if (tile.type === 'utility') {
    if (state.utilityRollOverride !== null) {
      return 10 * state.utilityRollOverride;
    }
    const ownedCount = UTILITY_TILES.filter(
      (idx) => state.properties[idx]?.ownerId === prop.ownerId
    ).length;
    const mult = ownedCount >= 2 ? 10 : 4;
    return mult * diceTotal;
  }

  return 0;
}

export function calculateNetWorth(state: GameState, playerId: string): number {
  const player = getPlayerById(state, playerId);
  if (!player || player.bankrupt) return 0;

  let total = player.cash;
  for (const [idxStr, prop] of Object.entries(state.properties)) {
    if (prop.ownerId !== playerId) continue;
    const idx = Number(idxStr);
    const tile = getTile(idx);
    const price = tile.price ?? 0;
    total += prop.mortgaged ? Math.floor(price / 2) : price;
    if (prop.houses > 0 && tile.houseCost) {
      total += Math.floor((prop.houses * tile.houseCost) / 2);
    }
  }
  return total;
}

export function calculateLiquidatableValue(state: GameState, playerId: string): number {
  const player = getPlayerById(state, playerId);
  if (!player || player.bankrupt) return 0;

  let total = player.cash;
  for (const [idxStr, prop] of Object.entries(state.properties)) {
    if (prop.ownerId !== playerId) continue;
    const idx = Number(idxStr);
    const tile = getTile(idx);
    if (!prop.mortgaged) {
      total += getMortgageValue(idx);
    }
    if (prop.houses > 0 && tile.houseCost) {
      total += Math.floor((prop.houses * tile.houseCost) / 2);
    }
  }
  return total;
}

export function isTileTradeable(state: GameState, playerId: string, tileIndex: number): boolean {
  const prop = state.properties[tileIndex];
  if (!prop || prop.ownerId !== playerId) return false;
  if (prop.houses > 0) {
    return false;
  }
  return true;
}

export function countPlayerBuildings(
  state: GameState,
  playerId: string
): { houses: number; hotels: number } {
  let houses = 0;
  let hotels = 0;
  for (const prop of Object.values(state.properties)) {
    if (prop.ownerId !== playerId) continue;
    if (prop.houses === 5) hotels += 1;
    else houses += prop.houses;
  }
  return { houses, hotels };
}

export function findNearestTileOfType(
  fromIndex: number,
  targetType: 'transport' | 'utility'
): { tileIndex: number; passedGo: boolean } {
  for (let offset = 1; offset <= 40; offset++) {
    const idx = (fromIndex + offset) % 40;
    if (BOARD_TILES[idx].type === targetType) {
      return { tileIndex: idx, passedGo: fromIndex + offset >= 40 };
    }
  }
  return { tileIndex: fromIndex, passedGo: false };
}
