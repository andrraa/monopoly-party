import { useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import type { GameState } from '@shared/types/game';
import { getBuildingSlotPosition } from './boardCoords';

function ChubbyHouse({ position, rotY }: { position: [number, number, number]; rotY: number }) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <RoundedBox args={[0.16, 0.14, 0.16]} radius={0.03} smoothness={2} position={[0, 0.07, 0]} castShadow>
        <meshStandardMaterial color="#DCFCE7" roughness={0.6} />
      </RoundedBox>
      {/* Mint Joglo roof */}
      <mesh position={[0, 0.18, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[0.15, 0.12, 4]} />
        <meshStandardMaterial color="#10B981" roughness={0.5} />
      </mesh>
    </group>
  );
}

function ChubbyHotel({ position, rotY }: { position: [number, number, number]; rotY: number }) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <RoundedBox args={[0.32, 0.28, 0.2]} radius={0.04} smoothness={2} position={[0, 0.14, 0]} castShadow>
        <meshStandardMaterial color="#EF4444" roughness={0.5} />
      </RoundedBox>
      <RoundedBox args={[0.36, 0.08, 0.24]} radius={0.03} smoothness={2} position={[0, 0.3, 0]} castShadow>
        <meshStandardMaterial color="#FBBF24" roughness={0.35} metalness={0.3} />
      </RoundedBox>
      <mesh position={[0, 0.4, 0]} castShadow>
        <sphereGeometry args={[0.06, 10, 10]} />
        <meshStandardMaterial color="#FDE047" emissive="#F59E0B" emissiveIntensity={0.35} roughness={0.3} />
      </mesh>
    </group>
  );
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
        <ChubbyHouse key={h.key} position={h.pos} rotY={h.rotY} />
      ))}
      {items.hotels.map((ht) => (
        <ChubbyHotel key={ht.key} position={ht.pos} rotY={ht.rotY} />
      ))}
    </group>
  );
}
