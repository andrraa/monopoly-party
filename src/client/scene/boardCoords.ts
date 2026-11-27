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

const SLOT_OFFSETS: readonly [number, number][] = [
  [-0.24, -0.18],
  [0.24, -0.18],
  [-0.24, 0.24],
  [0.24, 0.24],
];

export function getPawnWorldPosition(
  tileIndex: number,
  slotIndex: number,
  inJail: boolean
): [number, number, number] {
  const t = getTileTransform(tileIndex);
  const [ox, oz] = SLOT_OFFSETS[slotIndex % 4];

  if (tileIndex === 10) {
    if (inJail) {
      // Inside cell area (top-right quadrant of corner 10)
      return [t.x + 0.16 + ox * 0.55, 0.2, t.z - 0.16 + oz * 0.55];
    }
    // Just visiting rim (outer corner edge)
    return [t.x - 0.52 + (slotIndex % 2) * 0.3, 0.2, t.z + 0.52 - Math.floor(slotIndex / 2) * 0.3];
  }

  // Rotate local offset by tile rotY
  const cos = Math.cos(t.rotY);
  const sin = Math.sin(t.rotY);
  const wx = t.x + ox * cos + oz * sin;
  const wz = t.z - ox * sin + oz * cos;
  return [wx, 0.2, wz];
}

export function getBuildingSlotPosition(
  tileIndex: number,
  houseIndex: number,
  totalHouses: number
): [number, number, number, number] {
  const t = getTileTransform(tileIndex);
  // Color strip sits on the inner edge (local z = -EDGE_DEPTH/2 + 0.2)
  const localZ = -EDGE_DEPTH * 0.5 + 0.21;
  const span = 0.68;
  const localX =
    totalHouses <= 1 ? 0 : -span * 0.5 + (houseIndex / (totalHouses - 1)) * span;
  const cos = Math.cos(t.rotY);
  const sin = Math.sin(t.rotY);
  const wx = t.x + localX * cos + localZ * sin;
  const wz = t.z - localX * sin + localZ * cos;
  return [wx, 0.21, wz, t.rotY];
}

export function getOwnerPinPosition(tileIndex: number): [number, number, number] {
  const t = getTileTransform(tileIndex);
  const localZ = t.depth * 0.5 - 0.15;
  const cos = Math.cos(t.rotY);
  const sin = Math.sin(t.rotY);
  return [t.x + localZ * sin, 0.21, t.z + localZ * cos];
}
