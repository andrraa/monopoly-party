import { useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import { BOARD_TILES, GROUP_COLORS } from '@shared/data/boardIndonesia';
import type { GameState } from '@shared/types/game';
import {
  BOARD_OUTER_HALF,
  getOwnerPinPosition,
  getTileTransform,
} from './boardCoords';
import { getTileTexture } from './tileTextures';

interface IndonesiaBoardProps {
  gameState: GameState;
  onSelectTile: (tileIndex: number) => void;
}

export function IndonesiaBoard({ gameState, onSelectTile }: IndonesiaBoardProps) {
  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const activeTileIndex = currentPlayer && !currentPlayer.bankrupt ? currentPlayer.position : -1;

  const textures = useMemo(() => BOARD_TILES.map((t) => getTileTexture(t)), []);

  return (
    <group>
      {/* Chunky warm wooden frame base */}
      <RoundedBox
        args={[BOARD_OUTER_HALF * 2 + 0.55, 0.36, BOARD_OUTER_HALF * 2 + 0.55]}
        radius={0.14}
        smoothness={4}
        position={[0, -0.08, 0]}
        receiveShadow
      >
        <meshStandardMaterial color="#D99B52" roughness={0.72} metalness={0.05} />
      </RoundedBox>

      {/* Inner cream board rim */}
      <RoundedBox
        args={[BOARD_OUTER_HALF * 2 + 0.16, 0.22, BOARD_OUTER_HALF * 2 + 0.16]}
        radius={0.08}
        smoothness={3}
        position={[0, 0.04, 0]}
        receiveShadow
      >
        <meshStandardMaterial color="#FDE6BA" roughness={0.78} />
      </RoundedBox>

      {/* 40 Chubby Bevelled Tiles */}
      {BOARD_TILES.map((tile, idx) => {
        const tf = getTileTransform(idx);
        const prop = gameState.properties[idx];
        const owner = prop?.ownerId
          ? gameState.players.find((p) => p.id === prop.ownerId)
          : undefined;
        const isCurrentPos = idx === activeTileIndex;
        const groupColor = tile.group ? GROUP_COLORS[tile.group] : '#FFF8EC';

        return (
          <group key={idx}>
            <group
              position={[tf.x, 0.13, tf.z]}
              rotation={[0, tf.rotY, 0]}
              onClick={(e) => {
                e.stopPropagation();
                onSelectTile(idx);
              }}
            >
              {/* Tile base */}
              <RoundedBox
                args={[tf.width - 0.05, 0.14, tf.depth - 0.05]}
                radius={0.045}
                smoothness={2}
                castShadow
                receiveShadow
              >
                <meshStandardMaterial
                  color={prop?.mortgaged ? '#CBD5E1' : '#FFF9EE'}
                  roughness={0.7}
                />
              </RoundedBox>

              {/* Top printed canvas label */}
              <mesh position={[0, 0.072, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <planeGeometry args={[tf.width - 0.1, tf.depth - 0.1]} />
                <meshStandardMaterial map={textures[idx]} roughness={0.75} />
              </mesh>

              {/* Subtle 3D chubby color strip bar on inner edge */}
              {tile.type === 'property' && tile.group && (
                <RoundedBox
                  args={[tf.width - 0.12, 0.04, 0.26]}
                  radius={0.015}
                  smoothness={2}
                  position={[0, 0.065, -tf.depth * 0.5 + 0.2]}
                >
                  <meshStandardMaterial color={groupColor} roughness={0.45} />
                </RoundedBox>
              )}

              {/* Active turn tile highlight */}
              {isCurrentPos && (
                <mesh position={[0, 0.075, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.38, 0.46, 24]} />
                  <meshBasicMaterial color={currentPlayer?.color ?? '#FACC15'} transparent opacity={0.85} />
                </mesh>
              )}
            </group>

            {/* Chubby owner pin marker on outer edge */}
            {owner && (
              <group position={getOwnerPinPosition(idx)}>
                <mesh position={[0, 0.06, 0]} castShadow>
                  <cylinderGeometry args={[0.09, 0.11, 0.1, 12]} />
                  <meshStandardMaterial color={owner.color} roughness={0.45} />
                </mesh>
                <mesh position={[0, 0.14, 0]} castShadow>
                  <sphereGeometry args={[0.075, 12, 12]} />
                  <meshStandardMaterial
                    color={prop?.mortgaged ? '#64748B' : owner.color}
                    roughness={0.4}
                  />
                </mesh>
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
}
