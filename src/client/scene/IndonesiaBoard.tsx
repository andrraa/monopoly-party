import { memo, useEffect, useMemo, useRef } from 'react';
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

const OWNER_BAR_GEO = new THREE.BoxGeometry(1.01, 0.18, 0.34);
const OWNER_TRIM_GEO = new THREE.BoxGeometry(1.05, 0.06, 0.39);
const FLAG_POLE_GEO = new THREE.CylinderGeometry(0.026, 0.032, 1.05, 8);
const FLAG_FINIAL_GEO = new THREE.SphereGeometry(0.052, 8, 6);
const FLAG_PENNANT_GEO = new THREE.BoxGeometry(0.42, 0.24, 0.035);
const PULSE_RING_GEO = new THREE.RingGeometry(0.32, 0.44, 24);

/**
 * Primary ownership indicator: a full-tile-width player-colored band along the outer
 * wooden rim (topmost layer, never covered by houses or tokens) paired with a tall
 * owner-colored flag at the outer corner. Pulses brightly when ownership transfers.
 */
const OwnershipBand = memo(function OwnershipBand({
  tileIndex,
  color,
  mortgaged,
}: {
  tileIndex: number;
  color: string;
  mortgaged: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const barMatRef = useRef<THREE.MeshLambertMaterial>(null);
  const flagMatRef = useRef<THREE.MeshLambertMaterial>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const prevColorRef = useRef<string | null>(null);
  const pulseRef = useRef(0);

  const { pos, rotY } = useMemo(() => {
    const tf = getTileTransform(tileIndex);
    const localZ = tf.depth * 0.5 + 0.16;
    const cos = Math.cos(tf.rotY);
    const sin = Math.sin(tf.rotY);
    const wx = tf.x + localZ * sin;
    const wz = tf.z + localZ * cos;
    return { pos: [wx, 0.24, wz] as [number, number, number], rotY: tf.rotY };
  }, [tileIndex]);

  useEffect(() => {
    if (prevColorRef.current !== null && prevColorRef.current !== color) {
      // Ownership changed (e.g., Ambil Alih or Trade) — run strong 2.8s pulse
      pulseRef.current = 2.8;
    } else if (prevColorRef.current === null) {
      // Freshly acquired tile — subtle pop-in pulse
      pulseRef.current = 1.0;
    }
    prevColorRef.current = color;
  }, [color]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const baseEmissive = mortgaged ? 0.05 : 0.36;
    if (pulseRef.current > 0) {
      pulseRef.current = Math.max(0, pulseRef.current - dt);
      const t = pulseRef.current;
      const wave = Math.abs(Math.sin(t * 7.5));
      const em = baseEmissive + wave * 0.9;
      if (barMatRef.current) barMatRef.current.emissiveIntensity = em;
      if (flagMatRef.current) flagMatRef.current.emissiveIntensity = em;
      if (groupRef.current) {
        groupRef.current.position.y = pos[1] + wave * 0.12;
      }
      if (ringRef.current) {
        ringRef.current.visible = true;
        const s = 1 + (1 - (t % 0.7) / 0.7) * 1.1;
        ringRef.current.scale.setScalar(s);
      }
    } else {
      if (barMatRef.current) barMatRef.current.emissiveIntensity = baseEmissive;
      if (flagMatRef.current) flagMatRef.current.emissiveIntensity = baseEmissive;
      if (groupRef.current) groupRef.current.position.y = pos[1];
      if (ringRef.current) ringRef.current.visible = false;
    }
  });

  const fill = mortgaged ? '#64748b' : color;

  return (
    <group ref={groupRef} position={pos} rotation={[0, rotY, 0]}>
      {/* Dark wooden frame for crisp high contrast */}
      <mesh position={[0, -0.06, 0]} geometry={OWNER_TRIM_GEO} material={pmMat('#1f130a')} />
      {/* Bold full-width player-colored ownership ribbon */}
      <mesh geometry={OWNER_BAR_GEO} castShadow renderOrder={6}>
        <meshLambertMaterial
          ref={barMatRef}
          color={fill}
          emissive={fill}
          emissiveIntensity={mortgaged ? 0.05 : 0.36}
          flatShading
        />
      </mesh>
      {/* Tall owner-colored flag at outer corner (clearly visible from Diorama) */}
      <group position={[0.4, 0.06, 0]}>
        <mesh position={[0, 0.52, 0]} geometry={FLAG_POLE_GEO} material={pmMat('#3a2410')} castShadow />
        <mesh position={[0, 1.07, 0]} geometry={FLAG_FINIAL_GEO} material={pmMat('#f2b705')} />
        <mesh position={[-0.21, 0.9, 0]} geometry={FLAG_PENNANT_GEO} castShadow>
          <meshLambertMaterial
            ref={flagMatRef}
            color={fill}
            emissive={fill}
            emissiveIntensity={mortgaged ? 0.05 : 0.38}
            flatShading
          />
        </mesh>
      </group>
      {/* Ownership transfer pulse ring */}
      <mesh
        ref={ringRef}
        position={[0, 0.11, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={PULSE_RING_GEO}
        visible={false}
      >
        <meshBasicMaterial color="#f2b705" transparent opacity={0.85} />
      </mesh>
    </group>
  );
});

export function IndonesiaBoard({ gameState, onSelectTile }: IndonesiaBoardProps) {
  const { staticBoard, tileFacesGeo, atlasTexture, tileTransforms } = useMemo(() => {
    const outerSpan = BOARD_OUTER_HALF * 2;
    const root = new THREE.Group();

    const base1 = new THREE.Mesh(
      new THREE.BoxGeometry(outerSpan + 0.96, 0.44, outerSpan + 0.96),
      pmMat('#5f3c1a')
    );
    base1.position.set(0, -0.18, 0);
    base1.receiveShadow = true;
    base1.castShadow = true;
    root.add(base1);

    const base2 = new THREE.Mesh(
      new THREE.BoxGeometry(outerSpan + 0.56, 0.2, outerSpan + 0.56),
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

  const ownedBands = useMemo(() => {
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

      {/* Bold player-colored ownership bars along the outer rim */}
      {ownedBands.map((b) => (
        <OwnershipBand key={`own_${b.idx}`} tileIndex={b.idx} color={b.color} mortgaged={b.mortgaged} />
      ))}
    </group>
  );
}
