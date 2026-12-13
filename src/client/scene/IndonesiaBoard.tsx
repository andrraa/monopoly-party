import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BOARD_TILES } from '@shared/data/boardIndonesia';
import type { GameState } from '@shared/types/game';
import { BOARD_OUTER_HALF, getTileTransform } from './boardCoords';
import { getTileTexture } from './tileTextures';

interface IndonesiaBoardProps {
  gameState: GameState;
  onSelectTile: (tileIndex: number) => void;
}

function OwnershipFlag({
  tileIndex,
  color,
  mortgaged,
}: {
  tileIndex: number;
  color: string;
  mortgaged: boolean;
}) {
  const flagRef = useRef<THREE.Group>(null);
  const tf = getTileTransform(tileIndex);

  const { pos, rotY } = useMemo(() => {
    // Sit neatly near the inner-left edge of the tile so it doesn't collide with Joglo houses
    const localX = -tf.width * 0.34;
    const localZ = -tf.depth * 0.5 + 0.22;
    const cos = Math.cos(tf.rotY);
    const sin = Math.sin(tf.rotY);
    const wx = tf.x + localX * cos + localZ * sin;
    const wz = tf.z - localX * sin + localZ * cos;
    return { pos: [wx, 0.2, wz] as [number, number, number], rotY: tf.rotY };
  }, [tf]);

  useFrame(({ clock }) => {
    if (flagRef.current) {
      flagRef.current.rotation.y = rotY + Math.sin(clock.elapsedTime * 2.4 + tileIndex) * 0.14;
    }
  });

  return (
    <group ref={flagRef} position={pos} rotation={[0, rotY, 0]}>
      {/* Wooden pole */}
      <mesh position={[0, 0.28, 0]} castShadow>
        <cylinderGeometry args={[0.02, 0.022, 0.56, 8]} />
        <meshStandardMaterial color="#5f3c1a" roughness={0.85} flatShading />
      </mesh>
      {/* Gold finial */}
      <mesh position={[0, 0.58, 0]}>
        <sphereGeometry args={[0.04, 10, 8]} />
        <meshStandardMaterial color="#f2b705" roughness={0.35} metalness={0.5} />
      </mesh>
      {/* Player-colored cloth */}
      <mesh position={[0.16, 0.44, 0]} castShadow>
        <boxGeometry args={[0.31, 0.2, 0.024]} />
        <meshStandardMaterial
          color={mortgaged ? '#64748b' : color}
          roughness={0.55}
          flatShading
        />
      </mesh>
    </group>
  );
}

export function IndonesiaBoard({ gameState, onSelectTile }: IndonesiaBoardProps) {
  const textures = useMemo(() => BOARD_TILES.map((t) => getTileTexture(t)), []);
  const outerSpan = BOARD_OUTER_HALF * 2;

  return (
    <group>
      {/* Stacked warm Pasar Malam wooden board base */}
      <mesh position={[0, -0.18, 0]} receiveShadow castShadow>
        <boxGeometry args={[outerSpan + 0.9, 0.44, outerSpan + 0.9]} />
        <meshStandardMaterial color="#5f3c1a" roughness={0.85} flatShading />
      </mesh>
      <mesh position={[0, 0.06, 0]} receiveShadow castShadow>
        <boxGeometry args={[outerSpan + 0.42, 0.2, outerSpan + 0.42]} />
        <meshStandardMaterial color="#8a5a2b" roughness={0.82} flatShading />
      </mesh>
      <mesh position={[0, 0.13, 0]} receiveShadow>
        <boxGeometry args={[outerSpan + 0.18, 0.1, outerSpan + 0.18]} />
        <meshStandardMaterial color="#a5713d" roughness={0.8} flatShading />
      </mesh>

      {/* 40 Thick Cream Cardboard Tiles */}
      {BOARD_TILES.map((tile, idx) => {
        const tf = getTileTransform(idx);
        const prop = gameState.properties[idx];
        const owner = prop?.ownerId
          ? gameState.players.find((p) => p.id === prop.ownerId)
          : undefined;

        return (
          <group key={idx}>
            <group
              position={[tf.x, 0.13, tf.z]}
              rotation={[0, tf.rotY, 0]}
              onClick={(e) => {
                if (e.delta > 6) return;
                e.stopPropagation();
                onSelectTile(idx);
              }}
            >
              {/* Thick cardboard block */}
              <mesh receiveShadow>
                <boxGeometry args={[tf.width - 0.04, 0.14, tf.depth - 0.04]} />
                <meshStandardMaterial
                  color={prop?.mortgaged ? '#b8b0a0' : '#e8d9b0'}
                  roughness={0.85}
                />
              </mesh>

              {/* Top printed tile face */}
              <mesh position={[0, 0.072, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <planeGeometry args={[tf.width - 0.05, tf.depth - 0.05]} />
                <meshStandardMaterial
                  map={textures[idx]}
                  color={prop?.mortgaged ? '#d6d0c4' : '#ffffff'}
                  roughness={0.82}
                  metalness={0.01}
                />
              </mesh>
            </group>

            {owner && (
              <OwnershipFlag
                tileIndex={idx}
                color={owner.color}
                mortgaged={Boolean(prop?.mortgaged)}
              />
            )}
          </group>
        );
      })}
    </group>
  );
}
