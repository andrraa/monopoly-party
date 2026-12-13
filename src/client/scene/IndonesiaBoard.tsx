import { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BOARD_TILES } from '@shared/data/boardIndonesia';
import type { GameState } from '@shared/types/game';
import { BOARD_OUTER_HALF, getTileTransform } from './boardCoords';
import { optimizeStaticGroup, pmMat } from './characterModels';
import { getBoardTileAtlas } from './tileTextures';

interface IndonesiaBoardProps {
  gameState: GameState;
  onSelectTile: (tileIndex: number) => void;
}

const FLAG_POLE_GEO = new THREE.CylinderGeometry(0.02, 0.022, 0.56, 7);
const FLAG_FINIAL_GEO = new THREE.SphereGeometry(0.04, 8, 6);
const FLAG_CLOTH_GEO = new THREE.BoxGeometry(0.31, 0.2, 0.024);

const OwnershipFlag = memo(function OwnershipFlag({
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
      <mesh position={[0, 0.28, 0]} geometry={FLAG_POLE_GEO} material={pmMat('#5f3c1a')} castShadow />
      <mesh position={[0, 0.58, 0]} geometry={FLAG_FINIAL_GEO} material={pmMat('#f2b705')} />
      <mesh position={[0.16, 0.44, 0]} geometry={FLAG_CLOTH_GEO} castShadow>
        <meshLambertMaterial color={mortgaged ? '#64748b' : color} flatShading />
      </mesh>
    </group>
  );
});

export function IndonesiaBoard({ gameState, onSelectTile }: IndonesiaBoardProps) {
  const { staticBoard, tileFacesGeo, atlasTexture, tileTransforms } = useMemo(() => {
    const outerSpan = BOARD_OUTER_HALF * 2;
    const root = new THREE.Group();

    const base1 = new THREE.Mesh(
      new THREE.BoxGeometry(outerSpan + 0.9, 0.44, outerSpan + 0.9),
      pmMat('#5f3c1a')
    );
    base1.position.set(0, -0.18, 0);
    base1.receiveShadow = true;
    base1.castShadow = true;
    root.add(base1);

    const base2 = new THREE.Mesh(
      new THREE.BoxGeometry(outerSpan + 0.42, 0.2, outerSpan + 0.42),
      pmMat('#8a5a2b')
    );
    base2.position.set(0, 0.06, 0);
    base2.receiveShadow = true;
    base2.castShadow = true;
    root.add(base2);

    const base3 = new THREE.Mesh(
      new THREE.BoxGeometry(outerSpan + 0.18, 0.1, outerSpan + 0.18),
      pmMat('#a5713d')
    );
    base3.position.set(0, 0.13, 0);
    base3.receiveShadow = true;
    root.add(base3);

    const cardMat = pmMat('#e8d9b0');
    const atlas = getBoardTileAtlas(BOARD_TILES);
    const transforms = BOARD_TILES.map((_, idx) => getTileTransform(idx));
    const faceGeos: THREE.BufferGeometry[] = [];
    const rotMat = new THREE.Matrix4();
    const posMat = new THREE.Matrix4();
    const euler = new THREE.Euler();

    for (let idx = 0; idx < transforms.length; idx++) {
      const tf = transforms[idx];
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(tf.width - 0.04, 0.14, tf.depth - 0.04),
        cardMat
      );
      block.position.set(tf.x, 0.13, tf.z);
      block.rotation.y = tf.rotY;
      block.receiveShadow = true;
      root.add(block);

      // Build 1 quad per tile (2 triangles) with atlas UVs so all 40 tiles draw in 1 call
      const rawPlane = new THREE.PlaneGeometry(tf.width - 0.05, tf.depth - 0.05);
      const plane = rawPlane.toNonIndexed();
      rawPlane.dispose();

      const col = idx % atlas.cols;
      const row = Math.floor(idx / atlas.cols);
      const u0 = (col * atlas.cellW + 1) / atlas.atlasW;
      const u1 = ((col + 1) * atlas.cellW - 1) / atlas.atlasW;
      const v1 = 1 - (row * atlas.cellH + 1) / atlas.atlasH;
      const v0 = 1 - ((row + 1) * atlas.cellH - 1) / atlas.atlasH;

      const uv = plane.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
      }

      euler.set(-Math.PI / 2, 0, tf.rotY, 'XYZ');
      rotMat.makeRotationFromEuler(euler);
      posMat.makeTranslation(tf.x, 0.202, tf.z);
      plane.applyMatrix4(rotMat);
      plane.applyMatrix4(posMat);
      faceGeos.push(plane);
    }

    const mergedFaces = mergeGeometries(faceGeos, false)!;
    for (const g of faceGeos) g.dispose();

    return {
      staticBoard: optimizeStaticGroup(root),
      tileFacesGeo: mergedFaces,
      atlasTexture: atlas.texture,
      tileTransforms: transforms,
    };
  }, []);

  const ownerById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of gameState.players) map.set(p.id, p.color);
    return map;
  }, [gameState.players]);

  const mortgagedTiles = useMemo(() => {
    const list: number[] = [];
    for (let idx = 0; idx < BOARD_TILES.length; idx++) {
      if (gameState.properties[idx]?.mortgaged) list.push(idx);
    }
    return list;
  }, [gameState.properties]);

  const ownedFlags = useMemo(() => {
    const list: Array<{ idx: number; color: string; mortgaged: boolean }> = [];
    for (let idx = 0; idx < BOARD_TILES.length; idx++) {
      const prop = gameState.properties[idx];
      const color = prop?.ownerId ? ownerById.get(prop.ownerId) : undefined;
      if (color) list.push({ idx, color, mortgaged: Boolean(prop?.mortgaged) });
    }
    return list;
  }, [gameState.properties, ownerById]);

  return (
    <group>
      <primitive object={staticBoard} />

      {/* All 40 printed tile faces rendered in 1 draw call via single texture atlas */}
      <mesh
        geometry={tileFacesGeo}
        receiveShadow
        onClick={(e) => {
          if (e.delta > 6 || e.faceIndex == null) return;
          e.stopPropagation();
          const tileIdx = Math.floor(e.faceIndex / 2);
          if (tileIdx >= 0 && tileIdx < BOARD_TILES.length) {
            onSelectTile(tileIdx);
          }
        }}
      >
        <meshLambertMaterial map={atlasTexture} />
      </mesh>

      {/* Subtle dimming overlay only on mortgaged tiles */}
      {mortgagedTiles.map((idx) => {
        const tf = tileTransforms[idx];
        return (
          <mesh
            key={`mort_${idx}`}
            position={[tf.x, 0.205, tf.z]}
            rotation={[-Math.PI / 2, 0, tf.rotY]}
          >
            <planeGeometry args={[tf.width - 0.05, tf.depth - 0.05]} />
            <meshBasicMaterial color="#1e293b" transparent opacity={0.38} depthWrite={false} />
          </mesh>
        );
      })}

      {/* Animated ownership flags */}
      {ownedFlags.map((f) => (
        <OwnershipFlag key={`flag_${f.idx}`} tileIndex={f.idx} color={f.color} mortgaged={f.mortgaged} />
      ))}
    </group>
  );
}
