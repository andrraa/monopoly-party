import { describe, expect, it } from 'vitest';
import { getBuildingSlotPosition, getPawnSlotPlacement } from '../src/client/scene/boardCoords';

function dist2D(a: [number, number, number], b: [number, number, number]): number {
  return Math.hypot(a[0] - b[0], a[2] - b[2]);
}

describe('Board 3D pawn slot spacing', () => {
  it('separates 2, 3, and 4 pawns on MULAI (corner) without disc overlap', () => {
    for (const count of [2, 3, 4]) {
      const placements = Array.from({ length: count }, (_, slot) =>
        getPawnSlotPlacement(0, slot, count, false)
      );
      const discDiameter = 2 * 0.31 * placements[0].scale;
      for (let i = 0; i < count; i++) {
        for (let j = i + 1; j < count; j++) {
          expect(dist2D(placements[i].pos, placements[j].pos)).toBeGreaterThan(discDiameter + 0.05);
        }
      }
    }
  });

  it('separates 2, 3, and 4 pawns on edge city tiles without disc overlap or Joglo collision', () => {
    for (const tileIdx of [1, 14, 25, 37]) {
      const hotel = getBuildingSlotPosition(tileIdx, 0, 1);
      for (const count of [2, 3, 4]) {
        const placements = Array.from({ length: count }, (_, slot) =>
          getPawnSlotPlacement(tileIdx, slot, count, false)
        );
        const discDiameter = 2 * 0.31 * placements[0].scale;
        for (let i = 0; i < count; i++) {
          for (let j = i + 1; j < count; j++) {
            expect(dist2D(placements[i].pos, placements[j].pos)).toBeGreaterThan(discDiameter + 0.03);
          }
          // Ensure pawns stay clear of the inner color strip building slot
          expect(dist2D(placements[i].pos, [hotel[0], hotel[1], hotel[2]])).toBeGreaterThan(0.5);
        }
      }
    }
  });
});
