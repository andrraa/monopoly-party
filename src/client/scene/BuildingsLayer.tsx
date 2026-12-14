import { useMemo } from 'react';
import type { GameState } from '@shared/types/game';
import { getBuildingSlotPosition } from './boardCoords';
import { buildJogloHotel, buildJogloHouse } from './characterModels';

function JogloHouseInstance({
  position,
  rotY,
  scale,
  ownerColor,
}: {
  position: [number, number, number];
  rotY: number;
  scale: number;
  ownerColor?: string;
}) {
  const model = useMemo(() => buildJogloHouse(scale), [scale]);
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      {ownerColor && (
        <mesh position={[0, 0.025, 0]}>
          <boxGeometry args={[0.21 * scale, 0.05, 0.21 * scale]} />
          <meshLambertMaterial
            color={ownerColor}
            emissive={ownerColor}
            emissiveIntensity={0.25}
            flatShading
          />
        </mesh>
      )}
      <primitive object={model} position={[0, 0.03, 0]} />
    </group>
  );
}

function JogloHotelInstance({
  position,
  rotY,
  ownerColor,
}: {
  position: [number, number, number];
  rotY: number;
  ownerColor?: string;
}) {
  const model = useMemo(() => buildJogloHotel(1.62), []);
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      {ownerColor && (
        <mesh position={[0, 0.03, 0]}>
          <boxGeometry args={[0.52, 0.06, 0.32]} />
          <meshLambertMaterial
            color={ownerColor}
            emissive={ownerColor}
            emissiveIntensity={0.28}
            flatShading
          />
        </mesh>
      )}
      <primitive object={model} position={[0, 0.04, 0]} />
    </group>
  );
}

export function BuildingsLayer({ gameState }: { gameState: GameState }) {
  const items = useMemo(() => {
    const ownerColors = new Map<string, string>();
    for (const p of gameState.players) ownerColors.set(p.id, p.color);

    const houses: Array<{
      key: string;
      pos: [number, number, number];
      rotY: number;
      scale: number;
      ownerColor?: string;
    }> = [];
    const hotels: Array<{
      key: string;
      pos: [number, number, number];
      rotY: number;
      ownerColor?: string;
    }> = [];

    for (const [idxStr, prop] of Object.entries(gameState.properties)) {
      if (prop.houses <= 0) continue;
      const idx = Number(idxStr);
      const ownerColor = prop.ownerId ? ownerColors.get(prop.ownerId) : undefined;
      if (prop.houses === 5) {
        const [x, y, z, rotY] = getBuildingSlotPosition(idx, 0, 1);
        hotels.push({ key: `hotel_${idx}`, pos: [x, y, z], rotY, ownerColor });
      } else {
        const scale = prop.houses >= 4 ? 1.22 : prop.houses === 3 ? 1.34 : 1.46;
        for (let h = 0; h < prop.houses; h++) {
          const [x, y, z, rotY] = getBuildingSlotPosition(idx, h, prop.houses);
          houses.push({ key: `house_${idx}_${h}`, pos: [x, y, z], rotY, scale, ownerColor });
        }
      }
    }
    return { houses, hotels };
  }, [gameState.properties, gameState.players]);

  return (
    <group>
      {items.houses.map((h) => (
        <JogloHouseInstance
          key={h.key}
          position={h.pos}
          rotY={h.rotY}
          scale={h.scale}
          ownerColor={h.ownerColor}
        />
      ))}
      {items.hotels.map((ht) => (
        <JogloHotelInstance
          key={ht.key}
          position={ht.pos}
          rotY={ht.rotY}
          ownerColor={ht.ownerColor}
        />
      ))}
    </group>
  );
}
