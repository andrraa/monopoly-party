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

export function canBuildHouse(
  state: GameState,
  playerId: string,
  tileIndex: number
): { ok: boolean; reason?: string } {
  const tile = getTile(tileIndex);
  if (tile.type !== 'property' || !tile.group || !tile.houseCost) {
    return { ok: false, reason: 'Bukan petak properti bangunan.' };
  }
  const prop: PropertyState | undefined = state.properties[tileIndex];
  const player = getPlayerById(state, playerId);
  if (!prop || !player || player.bankrupt || prop.ownerId !== playerId) {
    return { ok: false, reason: 'Kamu tidak memiliki properti ini.' };
  }
  if (!ownsColorGroup(state, playerId, tile.group)) {
    return { ok: false, reason: 'Harus memiliki seluruh grup warna terlebih dahulu.' };
  }
  if (groupHasMortgagedTile(state, tile.group)) {
    return { ok: false, reason: 'Tidak bisa membangun saat ada properti di grup ini yang digadai.' };
  }
  if (prop.houses >= 5) {
    return { ok: false, reason: 'Sudah mencapai Hotel maksimal.' };
  }
  const { min } = getGroupHouseRange(state, tile.group);
  if (prop.houses > min) {
    return { ok: false, reason: 'Pembangunan harus merata (selisih maks 1 rumah per grup).' };
  }
  if (prop.houses < 4 && state.housesRemaining < 1) {
    return { ok: false, reason: 'Stok Rumah di Bank habis (maks 32).' };
  }
  if (prop.houses === 4 && state.hotelsRemaining < 1) {
    return { ok: false, reason: 'Stok Hotel di Bank habis (maks 12).' };
  }
  if (player.cash < tile.houseCost) {
    return { ok: false, reason: 'Uang tunai tidak cukup.' };
  }
  return { ok: true };
}

export function canSellHouse(
  state: GameState,
  playerId: string,
  tileIndex: number
): { ok: boolean; sellsWholeGroup?: boolean; reason?: string } {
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
  const { max } = getGroupHouseRange(state, tile.group);
  if (prop.houses < max) {
    return { ok: false, reason: 'Penjualan harus merata dari bangunan terbanyak di grup.' };
  }
  if (prop.houses === 5 && state.housesRemaining < 4) {
    // Bank lacks 4 houses to break 1 hotel into 4 houses: liquidates whole group cleanly
    return { ok: true, sellsWholeGroup: true };
  }
  return { ok: true, sellsWholeGroup: false };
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
  const tile = getTile(tileIndex);
  const prop = state.properties[tileIndex];
  if (!prop || prop.ownerId !== playerId) {
    return { ok: false, reason: 'Kamu tidak memiliki properti ini.' };
  }
  if (prop.mortgaged) {
    return { ok: false, reason: 'Properti sudah digadaikan.' };
  }
  if (tile.type === 'property' && tile.group && groupHasAnyBuildings(state, tile.group)) {
    return { ok: false, reason: 'Jual semua bangunan di grup warna ini sebelum menggadai.' };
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
  const tile = getTile(tileIndex);
  const prop = state.properties[tileIndex];
  if (!prop || prop.ownerId !== playerId) return false;
  if (tile.type === 'property' && tile.group && groupHasAnyBuildings(state, tile.group)) {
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
