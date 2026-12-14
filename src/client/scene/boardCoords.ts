export interface TileTransform {
  x: number;
  z: number;
  rotY: number; // Outward-facing Y rotation so text reads from outside the board
  width: number;
  depth: number;
  isCorner: boolean;
  side: 'bottom' | 'left' | 'top' | 'right' | 'corner';
}

// Board dimensions in world units (11x11 grid feel: corners = 1.65, edges = 1.05, 9 edges = 9.45)
// Total board span = 9.45 + 2 * 1.65 = 12.75 -> half = 6.375
export const CORNER_SIZE = 1.65;
export const EDGE_WIDTH = 1.05;
export const EDGE_DEPTH = 1.65;
export const BOARD_HALF = 4.5 * EDGE_WIDTH + CORNER_SIZE * 0.5; // 4.725 + 0.825 = 5.55 center of corner tiles
export const BOARD_OUTER_HALF = 4.5 * EDGE_WIDTH + CORNER_SIZE; // 6.375 outer edge

export function getTileTransform(index: number): TileTransform {
  const idx = ((index % 40) + 40) % 40;

  // Corners: 0 (bottom-right), 10 (bottom-left), 20 (top-left), 30 (top-right)
  if (idx === 0) {
    return {
      x: BOARD_HALF,
      z: BOARD_HALF,
      rotY: 0,
      width: CORNER_SIZE,
      depth: CORNER_SIZE,
      isCorner: true,
      side: 'corner',
    };
  }
  if (idx === 10) {
    return {
      x: -BOARD_HALF,
      z: BOARD_HALF,
      rotY: -Math.PI / 2,
      width: CORNER_SIZE,
      depth: CORNER_SIZE,
      isCorner: true,
      side: 'corner',
    };
  }
  if (idx === 20) {
    return {
      x: -BOARD_HALF,
      z: -BOARD_HALF,
      rotY: Math.PI,
      width: CORNER_SIZE,
      depth: CORNER_SIZE,
      isCorner: true,
      side: 'corner',
    };
  }
  if (idx === 30) {
    return {
      x: BOARD_HALF,
      z: -BOARD_HALF,
      rotY: Math.PI / 2,
      width: CORNER_SIZE,
      depth: CORNER_SIZE,
      isCorner: true,
      side: 'corner',
    };
  }

  // Bottom edge (1..9): moves from right (+x) to left (-x) at z = +BOARD_HALF
  if (idx > 0 && idx < 10) {
    const step = idx - 5; // -4..+4 -> tile 1 is at +4*EDGE_WIDTH, tile 9 is at -4*EDGE_WIDTH
    return {
      x: -step * EDGE_WIDTH,
      z: BOARD_HALF,
      rotY: 0,
      width: EDGE_WIDTH,
      depth: EDGE_DEPTH,
      isCorner: false,
      side: 'bottom',
    };
  }

  // Left edge (11..19): moves from bottom (+z) to top (-z) at x = -BOARD_HALF
  if (idx > 10 && idx < 20) {
    const step = idx - 15; // -4..+4 -> tile 11 is at +4, tile 19 is at -4
    return {
      x: -BOARD_HALF,
      z: -step * EDGE_WIDTH,
      rotY: -Math.PI / 2,
      width: EDGE_WIDTH,
      depth: EDGE_DEPTH,
      isCorner: false,
      side: 'left',
    };
  }

  // Top edge (21..29): moves from left (-x) to right (+x) at z = -BOARD_HALF
  if (idx > 20 && idx < 30) {
    const step = idx - 25;
    return {
      x: step * EDGE_WIDTH,
      z: -BOARD_HALF,
      rotY: Math.PI,
      width: EDGE_WIDTH,
      depth: EDGE_DEPTH,
      isCorner: false,
      side: 'top',
    };
  }

  // Right edge (31..39): moves from top (-z) to bottom (+z) at x = +BOARD_HALF
  const step = idx - 35;
  return {
    x: BOARD_HALF,
    z: step * EDGE_WIDTH,
    rotY: Math.PI / 2,
    width: EDGE_WIDTH,
    depth: EDGE_DEPTH,
    isCorner: false,
    side: 'right',
  };
}

export interface PawnSlotPlacement {
  pos: [number, number, number];
  scale: number;
}

// Inset slots keep all parts of every token (including wide discs & wings) strictly inside tile boundaries
const CORNER_2_SLOTS: readonly [number, number][] = [
  [-0.37, -0.14],
  [0.37, 0.14],
];

const CORNER_4_SLOTS: readonly [number, number][] = [
  [-0.37, -0.35],
  [0.37, -0.35],
  [-0.37, 0.37],
  [0.37, 0.37],
];

// Edge pawn zone stays in localZ in [-0.18, +0.68], inset from tile borders & clear of inner Joglo strip
const EDGE_2_SLOTS: readonly [number, number][] = [
  [-0.21, 0.04],
  [0.21, 0.48],
];

const EDGE_4_SLOTS: readonly [number, number][] = [
  [-0.24, 0.02],
  [0.24, 0.02],
  [-0.24, 0.49],
  [0.24, 0.49],
];

const JAIL_CELL_2_SLOTS: readonly [number, number][] = [
  [-0.22, 0],
  [0.22, 0],
];

const JAIL_CELL_4_SLOTS: readonly [number, number][] = [
  [-0.22, -0.21],
  [0.22, -0.21],
  [-0.22, 0.21],
  [0.22, 0.21],
];

const JAIL_VISITING_SLOTS: readonly [number, number][] = [
  [-0.54, 0.52],
  [-0.04, 0.54],
  [-0.54, -0.02],
  [0.44, 0.54],
];

export function getPawnSlotPlacement(
  tileIndex: number,
  localSlot: number,
  occupantCount: number,
  inJail: boolean
): PawnSlotPlacement {
  const t = getTileTransform(tileIndex);
  const count = Math.max(1, Math.min(4, occupantCount));
  const slot = Math.max(0, Math.min(3, localSlot));

  if (tileIndex === 10) {
    if (inJail) {
      if (count === 1) {
        return { pos: [t.x + 0.18, 0.2, t.z - 0.18], scale: 0.82 };
      }
      if (count === 2) {
        const [dx, dz] = JAIL_CELL_2_SLOTS[slot % 2];
        return { pos: [t.x + 0.18 + dx, 0.2, t.z - 0.18 + dz], scale: 0.68 };
      }
      const [dx, dz] = JAIL_CELL_4_SLOTS[slot % 4];
      return { pos: [t.x + 0.18 + dx, 0.2, t.z - 0.18 + dz], scale: 0.56 };
    }
    const [vx, vz] = JAIL_VISITING_SLOTS[slot % 4];
    const scale = count >= 3 ? 0.58 : count === 2 ? 0.72 : 0.84;
    return { pos: [t.x + vx, 0.2, t.z + vz], scale };
  }

  let ox = 0;
  let oz = t.isCorner ? 0 : 0.26;
  let scale = t.isCorner ? 0.88 : 0.86;

  if (t.isCorner) {
    if (count === 2) {
      [ox, oz] = CORNER_2_SLOTS[slot % 2];
      scale = 0.78;
    } else if (count >= 3) {
      [ox, oz] = CORNER_4_SLOTS[slot % 4];
      scale = 0.6;
    }
  } else {
    if (count === 2) {
      [ox, oz] = EDGE_2_SLOTS[slot % 2];
      scale = 0.72;
    } else if (count >= 3) {
      [ox, oz] = EDGE_4_SLOTS[slot % 4];
      scale = 0.58;
    }
  }

  // Rotate local offset by tile rotY
  const cos = Math.cos(t.rotY);
  const sin = Math.sin(t.rotY);
  const wx = t.x + ox * cos + oz * sin;
  const wz = t.z - ox * sin + oz * cos;
  return { pos: [wx, 0.2, wz], scale };
}

export function getPawnWorldPosition(
  tileIndex: number,
  slotIndex: number,
  inJail: boolean
): [number, number, number] {
  return getPawnSlotPlacement(tileIndex, slotIndex % 4, 4, inJail).pos;
}

export function getBuildingSlotPosition(
  tileIndex: number,
  houseIndex: number,
  totalHouses: number
): [number, number, number, number] {
  const t = getTileTransform(tileIndex);
  // Color strip sits on the inner edge (local z = -EDGE_DEPTH/2 .. -EDGE_DEPTH/2 + 0.33)
  const localZ = -EDGE_DEPTH * 0.5 + 0.17;
  const span = totalHouses === 2 ? 0.44 : totalHouses === 3 ? 0.68 : 0.8;
  const localX =
    totalHouses <= 1 ? 0 : -span * 0.5 + (houseIndex / (totalHouses - 1)) * span;
  const cos = Math.cos(t.rotY);
  const sin = Math.sin(t.rotY);
  const wx = t.x + localX * cos + localZ * sin;
  const wz = t.z - localX * sin + localZ * cos;
  return [wx, 0.205, wz, t.rotY];
}

export function getOwnerPinPosition(tileIndex: number): [number, number, number] {
  const t = getTileTransform(tileIndex);
  const localZ = t.depth * 0.5 - 0.15;
  const cos = Math.cos(t.rotY);
  const sin = Math.sin(t.rotY);
  return [t.x + localZ * sin, 0.21, t.z + localZ * cos];
}
