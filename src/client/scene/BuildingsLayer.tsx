import { useMemo } from 'react';
import type { GameState } from '@shared/types/game';
import { getBuildingSlotPosition } from './boardCoords';
import { buildJogloHotel, buildJogloHouse } from './characterModels';

function JogloHouseInstance({
  position,
  rotY,
}: {
  position: [number, number, number];
  rotY: number;
}) {
  const model = useMemo(() => buildJogloHouse(1.02), []);
  return <primitive object={model} position={position} rotation={[0, rotY, 0]} />;
}

function JogloHotelInstance({
  position,
  rotY,
}: {
  position: [number, number, number];
  rotY: number;
}) {
  const model = useMemo(() => buildJogloHotel(1.08), []);
  return <primitive object={model} position={position} rotation={[0, rotY, 0]} />;
}

export function BuildingsLayer({ gameState }: { gameState: GameState }) {
  const items = useMemo(() => {
    const houses: Array<{ key: string; pos: [number, number, number]; rotY: number }> = [];
    const hotels: Array<{ key: string; pos: [number, number, number]; rotY: number }> = [];

    for (const [idxStr, prop] of Object.entries(gameState.properties)) {
      if (prop.houses <= 0) continue;
      const idx = Number(idxStr);
      if (prop.houses === 5) {
        const [x, y, z, rotY] = getBuildingSlotPosition(idx, 0, 1);
        hotels.push({ key: `hotel_${idx}`, pos: [x, y, z], rotY });
      } else {
        for (let h = 0; h < prop.houses; h++) {
          const [x, y, z, rotY] = getBuildingSlotPosition(idx, h, prop.houses);
          houses.push({ key: `house_${idx}_${h}`, pos: [x, y, z], rotY });
        }
      }
    }
    return { houses, hotels };
  }, [gameState.properties]);

  return (
    <group>
      {items.houses.map((h) => (
        <JogloHouseInstance key={h.key} position={h.pos} rotY={h.rotY} />
      ))}
      {items.hotels.map((ht) => (
        <JogloHotelInstance key={ht.key} position={ht.pos} rotY={ht.rotY} />
      ))}
    </group>
  );
}
