import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  addLimb,
  buildLightStrand,
  buildNightStars,
  buildPasarMalamStall,
  buildPasarMalamTree,
  buildRefereeCat,
  optimizeStaticGroup,
  pmMat,
} from './characterModels';

export function NusantaraIsland({ diceAnimating = false }: { diceAnimating?: boolean }) {
  const catRef = useRef<THREE.Group>(null);
  const flameRef = useRef<THREE.Mesh>(null);

  const { worldRoot, catModel } = useMemo(() => {
    const root = new THREE.Group();

    // Deep night Pasar Malam ground disc + starfield
    const ground = new THREE.Mesh(
      new THREE.CylinderGeometry(24, 24.8, 0.5, 48),
      pmMat('#0d2242', 0.95)
    );
    ground.position.set(0, -0.66, 0);
    ground.receiveShadow = true;
    root.add(ground);

    root.add(buildNightStars(140, 46));

    // Inner Alun-Alun plaza floor (fits inside the 9.45 x 9.45 inner span of the board)
    const plaza = new THREE.Group();
    plaza.position.y = 0.2;
    root.add(plaza);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.08, 9.2), pmMat('#f6d488', 0.9));
    floor.position.set(0, 0.04, 0);
    floor.receiveShadow = true;
    plaza.add(floor);

    const circle = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.05, 36), pmMat('#ffedb8', 0.9));
    circle.position.set(0, 0.095, 0.45);
    circle.receiveShadow = true;
    plaza.add(circle);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.048, 8, 36), pmMat('#c94c3a', 0.7));
    ring.position.set(0, 0.125, 0.45);
    ring.rotation.x = Math.PI / 2;
    plaza.add(ring);

    // Monas landmark (back center)
    const monas = new THREE.Group();
    monas.position.set(0, 0.08, -1.75);
    plaza.add(monas);

    const mBase1 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.18, 1.55), pmMat('#b8a67e', 0.85));
    mBase1.position.y = 0.09;
    mBase1.castShadow = true;
    mBase1.receiveShadow = true;
    monas.add(mBase1);

    const mBase2 = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.34, 1.12), pmMat('#d9c49a', 0.85));
    mBase2.position.y = 0.35;
    mBase2.castShadow = true;
    mBase2.receiveShadow = true;
    monas.add(mBase2);

    const mShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.34, 2.3, 14), pmMat('#e8dcc0', 0.7));
    mShaft.position.y = 1.65;
    mShaft.castShadow = true;
    mShaft.receiveShadow = true;
    monas.add(mShaft);

    const mCup = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.22, 14), pmMat('#c9b896', 0.7));
    mCup.position.y = 2.9;
    mCup.castShadow = true;
    monas.add(mCup);

    // Small cultural stage (back left)
    const stage = new THREE.Group();
    stage.position.set(-2.95, 0.08, -2.55);
    stage.rotation.y = 0.5;
    plaza.add(stage);

    const sDeck = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 1.3), pmMat('#7a4a20'));
    sDeck.position.y = 0.12;
    sDeck.castShadow = true;
    sDeck.receiveShadow = true;
    stage.add(sDeck);

    const sBack = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.15, 0.09), pmMat('#27457a'));
    sBack.position.set(0, 0.82, -0.6);
    sBack.castShadow = true;
    stage.add(sBack);

    const sPosts: Array<[number, number]> = [
      [-0.95, 0.55],
      [0.95, 0.55],
      [-0.95, -0.55],
      [0.95, -0.55],
    ];
    for (const [px, pz] of sPosts) {
      addLimb(stage, px, 0.2, pz, px, 1.75, pz, 0.04, pmMat('#5f3c1a'));
    }
    const roofL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 0.95), pmMat('#c94c3a'));
    roofL.position.set(0, 1.98, 0.36);
    roofL.rotation.x = 0.5;
    roofL.castShadow = true;
    stage.add(roofL);

    const roofR = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 0.95), pmMat('#a83a2b'));
    roofR.position.set(0, 1.98, -0.36);
    roofR.rotation.x = -0.5;
    roofR.castShadow = true;
    stage.add(roofR);

    const performers: Array<[string, number]> = [
      ['#12907f', -0.55],
      ['#f2b705', 0],
      ['#e56aa0', 0.55],
    ];
    for (const [col, x] of performers) {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.52, 12), pmMat(col));
      body.position.set(x, 0.5, 0.05);
      body.castShadow = true;
      stage.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 11), pmMat('#f0c297', 0.6));
      head.position.set(x, 0.92, 0.05);
      stage.add(head);
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.2, 12), pmMat('#f2b705', 0.55));
      hat.position.set(x, 1.1, 0.05);
      stage.add(hat);
    }

    // Plaza trees
    const plazaTrees: Array<[number, number, number]> = [
      [-3.7, 1.7, 1.05],
      [3.7, 1.8, 1.15],
      [-3.8, -0.5, 0.9],
      [3.85, -0.35, 0.95],
      [1.95, -3.7, 0.9],
      [-1.95, -3.7, 0.85],
    ];
    for (const [x, z, s] of plazaTrees) {
      const tr = buildPasarMalamTree(s);
      tr.position.set(x, 0.08, z);
      plaza.add(tr);
    }

    // Wooden dice tray aligned with Dice3D (world z = 2.18, felt surface at world y = 0.45)
    const tray = new THREE.Group();
    tray.position.set(0, 0.08, 2.18);
    plaza.add(tray);

    const trayBase = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 1.38), pmMat('#7a4a20'));
    trayBase.position.y = 0.07;
    trayBase.receiveShadow = true;
    trayBase.castShadow = true;
    tray.add(trayBase);

    const walls: Array<[number, number, number, number, number, number]> = [
      [2.3, 0.3, 0.12, 0, 0.2, 0.64],
      [2.3, 0.3, 0.12, 0, 0.2, -0.64],
      [0.12, 0.3, 1.38, -1.09, 0.2, 0],
      [0.12, 0.3, 1.38, 1.09, 0.2, 0],
    ];
    for (const [w, h, d, x, y, z] of walls) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pmMat('#5f3c1a'));
      wall.position.set(x, y, z);
      wall.castShadow = true;
      wall.receiveShadow = true;
      tray.add(wall);
    }
    const felt = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.05, 1.14), pmMat('#2e9e6b', 0.92));
    felt.position.y = 0.15;
    felt.receiveShadow = true;
    tray.add(felt);

    // 4 corner plaza light poles + criss-cross glowing festival lights
    const poleCoords: Array<[number, number]> = [
      [-4.15, -4.15],
      [4.15, -4.15],
      [4.15, 4.15],
      [-4.15, 4.15],
    ];
    const tops: THREE.Vector3[] = [];
    for (const [px, pz] of poleCoords) {
      addLimb(plaza, px, 0, pz, px, 3.1, pz, 0.045, pmMat('#3a2a16', 0.9));
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 10, 8),
        pmMat('#f2b705', 0.4, { emissive: new THREE.Color('#f2b705'), emissiveIntensity: 1.4 })
      );
      cap.position.set(px, 3.18, pz);
      plaza.add(cap);
      tops.push(new THREE.Vector3(px, 3.1, pz));
    }
    for (let i = 0; i < 4; i++) {
      plaza.add(buildLightStrand(tops[i], tops[(i + 1) % 4], 0.55, 11));
    }
    plaza.add(buildLightStrand(tops[0], tops[2], 0.85, 13));
    plaza.add(buildLightStrand(tops[1], tops[3], 0.85, 13));

    // Surrounding Pasar Malam stalls + trees outside the board
    const stalls: Array<[number, number, number, string, string]> = [
      [-10.2, -4.6, 1.15, '#c94c3a', '#fff3d6'],
      [10.2, -4.8, -1.15, '#12907f', '#fff3d6'],
      [-10.4, 3.8, 1.7, '#f2b705', '#c94c3a'],
      [10.4, 3.6, -1.7, '#e56aa0', '#fff3d6'],
      [-5.6, -10.3, 0.25, '#2b6cb0', '#fff3d6'],
      [5.9, -10.3, -0.25, '#f07d2b', '#fff3d6'],
    ];
    for (const [x, z, ry, ca, cb] of stalls) {
      const st = buildPasarMalamStall(ca, cb);
      st.position.set(x, -0.4, z);
      st.rotation.y = ry;
      root.add(st);
    }

    const outerTrees: Array<[number, number, number]> = [
      [-9.1, -9.1, 1.7],
      [9.3, -8.9, 1.9],
      [-11.5, 0.4, 1.5],
      [11.7, 0.2, 1.6],
      [-3.1, -11.8, 2.0],
      [2.8, -12.0, 1.8],
    ];
    for (const [x, z, s] of outerTrees) {
      const tr = buildPasarMalamTree(s);
      tr.position.set(x, -0.4, z);
      root.add(tr);
    }

    // Back grand string lights
    addLimb(root, -10.0, -0.4, -7.2, -10.0, 3.6, -7.2, 0.055, pmMat('#3a2a16', 0.9));
    addLimb(root, 10.0, -0.4, -7.2, 10.0, 3.6, -7.2, 0.055, pmMat('#3a2a16', 0.9));
    root.add(
      buildLightStrand(
        new THREE.Vector3(-10.0, 3.6, -7.2),
        new THREE.Vector3(10.0, 3.6, -7.2),
        1.1,
        19
      )
    );

    const cat = buildRefereeCat();
    return { worldRoot: optimizeStaticGroup(root), catModel: cat };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (flameRef.current) {
      const s = 1 + Math.sin(t * 3.2) * 0.07;
      flameRef.current.scale.set(0.85 * s, 1.45 * (1 + Math.cos(t * 3.2) * 0.08), 0.85 * s);
    }
    if (catRef.current) {
      const excite = diceAnimating ? 0.28 : 0.14;
      catRef.current.rotation.y = -0.55 + Math.sin(t * (diceAnimating ? 4.2 : 0.9)) * excite;
      const parts = (catModel.userData.parts ?? {}) as { card?: THREE.Object3D };
      if (parts.card) {
        parts.card.rotation.z = 0.18 + Math.sin(t * 2.2) * 0.07;
      }
    }
  });

  return (
    <group>
      <primitive object={worldRoot} />

      {/* Warm plaza center light */}
      <pointLight position={[0, 3.8, 0.6]} intensity={32} distance={18} decay={1.7} color="#ffb85c" />

      {/* Animated Monas gold flame */}
      <mesh ref={flameRef} position={[0, 3.56, -1.75]} scale={[0.85, 1.45, 0.85]}>
        <sphereGeometry args={[0.21, 14, 11]} />
        <meshStandardMaterial
          color="#f2b705"
          emissive="#f2b705"
          emissiveIntensity={0.9}
          roughness={0.3}
          metalness={0.4}
        />
      </mesh>

      {/* Animated Orange Referee Cat holding Surprise Card */}
      <group ref={catRef} position={[2.65, 0.28, -1.55]} rotation={[0, -0.55, 0]} scale={1.25}>
        <primitive object={catModel} />
      </group>
    </group>
  );
}
