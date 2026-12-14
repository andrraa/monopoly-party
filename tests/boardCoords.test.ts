import { describe, expect, it } from 'vitest';
import {
  CORNER_SIZE,
  EDGE_DEPTH,
  EDGE_WIDTH,
  getBuildingSlotPosition,
  getPawnSlotPlacement,
  getTileTransform,
} from '../src/client/scene/boardCoords';

function dist2D(a: [number, number, number], b: [number, number, number]): number {
  return Math.hypot(a[0] - b[0], a[2] - b[2]);
}

describe('Board 3D pawn slot spacing & tile inset bounds', () => {
  const DISC_RADIUS = 0.365;

  it('separates 2, 3, and 4 pawns on MULAI (corner) with wide discs and stays inside tile', () => {
    const corner = getTileTransform(0);
    const half = CORNER_SIZE * 0.5;
    for (const count of [1, 2, 3, 4]) {
      const placements = Array.from({ length: count }, (_, slot) =>
        getPawnSlotPlacement(0, slot, count, false)
      );
      const discRadius = DISC_RADIUS * placements[0].scale;
      for (let i = 0; i < count; i++) {
        // Every disc stays strictly inset inside MULAI tile edges
        expect(Math.abs(placements[i].pos[0] - corner.x) + discRadius).toBeLessThan(half - 0.1);
        expect(Math.abs(placements[i].pos[2] - corner.z) + discRadius).toBeLessThan(half - 0.1);
        for (let j = i + 1; j < count; j++) {
          expect(dist2D(placements[i].pos, placements[j].pos)).toBeGreaterThan(discRadius * 2 + 0.04);
        }
      }
    }
  });

  it('separates 1-4 pawns on edge city tiles without disc overlap, tile spillover, or Joglo collision', () => {
    for (const tileIdx of [1, 14, 25, 37]) {
      const tf = getTileTransform(tileIdx);
      const hotel = getBuildingSlotPosition(tileIdx, 0, 1);
      const cos = Math.cos(tf.rotY);
      const sin = Math.sin(tf.rotY);

      for (const count of [1, 2, 3, 4]) {
        const placements = Array.from({ length: count }, (_, slot) =>
          getPawnSlotPlacement(tileIdx, slot, count, false)
        );
        const discRadius = DISC_RADIUS * placements[0].scale;
        for (let i = 0; i < count; i++) {
          // Convert world pos back to tile-local coords to verify strict inset
          const dx = placements[i].pos[0] - tf.x;
          const dz = placements[i].pos[2] - tf.z;
          const localX = dx * cos - dz * sin;
          const localZ = dx * sin + dz * cos;
          expect(Math.abs(localX) + discRadius).toBeLessThan(EDGE_WIDTH * 0.5 - 0.03);
          expect(Math.abs(localZ) + discRadius).toBeLessThan(EDGE_DEPTH * 0.5 - 0.04);

          for (let j = i + 1; j < count; j++) {
            expect(dist2D(placements[i].pos, placements[j].pos)).toBeGreaterThan(discRadius * 2 + 0.03);
          }
          // Ensure pawns stay clear of the inner color strip building slot
          expect(dist2D(placements[i].pos, [hotel[0], hotel[1], hotel[2]])).toBeGreaterThan(0.58);
        }
      }
    }
  });
});
