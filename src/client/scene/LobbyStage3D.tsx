import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { PawnId } from '@shared/types/game';
import { PAWN_ASSETS } from '../assets/manifest';
import { detectWebGLTier } from '../ui/PasarMalamArt';
import { LobbyStageFallback2D, WebGLErrorBoundary } from '../ui/PasarMalamFallback2D';
import {
  addLimb,
  buildCharacterModel,
  buildLightStrand,
  buildNightStars,
  buildPasarMalamStall,
  buildPasarMalamTree,
  idleAnimateCharacter,
  optimizeStaticGroup,
  pmMat,
} from './characterModels';

interface LobbyStage3DProps {
  selectedPawn: PawnId;
  activeColor: string;
  takenColors: Partial<Record<PawnId, string>>;
  onSelectPawn?: (pawn: PawnId) => void;
}

const EXTRA_ROT: Partial<Record<PawnId, number>> = {
  komodo: 0.45,
  bakso: -0.25,
  becak: 0.55,
  garuda: 0,
};

function StageReadyNotifier({ onReady }: { onReady: () => void }) {
  const firedRef = useRef(false);
  useFrame(() => {
    if (!firedRef.current) {
      firedRef.current = true;
      onReady();
    }
  });
  return null;
}

const LOADING_BULB_COLORS = ['#f2b705', '#f07d2b', '#e56aa0', '#7fd1c0', '#f6e27a'];

function PasarMalamStageBackdrop() {
  const backdrop = useMemo(() => {
    const root = new THREE.Group();

    const ground = new THREE.Mesh(
      new THREE.CylinderGeometry(13, 13.6, 0.5, 48),
      pmMat('#0e2748', 0.95)
    );
    ground.position.set(0, -0.26, 0);
    ground.receiveShadow = true;
    root.add(ground);

    root.add(buildNightStars(220, 30));

    // Stepped wooden stage + red carpet
    const step1 = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 5.3, 0.42, 40), pmMat('#5f3c1a', 0.85));
    step1.position.set(0, 0.21, 0);
    step1.receiveShadow = true;
    step1.castShadow = true;
    root.add(step1);

    const step2 = new THREE.Mesh(new THREE.CylinderGeometry(4.55, 4.75, 0.3, 40), pmMat('#8a5a2b', 0.82));
    step2.position.set(0, 0.56, 0);
    step2.receiveShadow = true;
    step2.castShadow = true;
    root.add(step2);

    const stageTop = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.3, 0.1, 40), pmMat('#a5713d', 0.8));
    stageTop.position.set(0, 0.76, 0);
    stageTop.receiveShadow = true;
    root.add(stageTop);

    const carpet = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.045, 32), pmMat('#a83a2b', 0.9));
    carpet.position.set(0, 0.83, 1.55);
    carpet.receiveShadow = true;
    root.add(carpet);

    // Side stalls + background trees
    const stallL = buildPasarMalamStall('#c94c3a', '#fff3d6');
    stallL.position.set(-6.4, 0, -3.4);
    stallL.rotation.y = 0.65;
    root.add(stallL);

    const stallR = buildPasarMalamStall('#12907f', '#fff3d6');
    stallR.position.set(6.4, 0, -3.6);
    stallR.rotation.y = -0.65;
    root.add(stallR);

    const trees: Array<[number, number, number]> = [
      [-5.2, -5.4, 1.5],
      [5.4, -5.6, 1.7],
      [0, -7.4, 1.9],
    ];
    for (const [x, z, s] of trees) {
      const tr = buildPasarMalamTree(s);
      tr.position.set(x, 0, z);
      root.add(tr);
    }

    // 4 poles + hanging festival lights
    const poleCoords: Array<[number, number]> = [
      [-5.6, 1.8],
      [5.6, 1.8],
      [-4.4, -4.6],
      [4.4, -4.6],
    ];
    const poleTops: THREE.Vector3[] = [];
    for (const [px, pz] of poleCoords) {
      addLimb(root, px, 0, pz, px, 3.6, pz, 0.05, pmMat('#3a2a16', 0.9));
      poleTops.push(new THREE.Vector3(px, 3.6, pz));
    }
    root.add(buildLightStrand(poleTops[2], poleTops[3], 0.65, 13));
    root.add(buildLightStrand(poleTops[0], poleTops[2], 0.55, 9));
    root.add(buildLightStrand(poleTops[3], poleTops[1], 0.55, 9));
    root.add(buildLightStrand(poleTops[0], poleTops[1], 0.8, 15));

    return optimizeStaticGroup(root);
  }, []);

  return <primitive object={backdrop} />;
}

function StageCharacterSlot({
  pawnId,
  index,
  selected,
  discColor,
  ringColor,
  reducedMotion,
  onSelect,
}: {
  pawnId: PawnId;
  index: number;
  selected: boolean;
  discColor: string;
  ringColor: string;
  reducedMotion: boolean;
  onSelect?: () => void;
}) {
  const holderRef = useRef<THREE.Group>(null);
  const modelWrapRef = useRef<THREE.Group>(null);

  const { home, baseRotY, phase, model } = useMemo(() => {
    // Wide semicircular theater horseshoe with an open center gap between Bakso (idx 2) & Becak (idx 3)
    // so the selected character stepping onto the center red carpet NEVER obscures any background character.
    const angle = -1.24 + (index / 5) * 2.48;
    const x = Math.sin(angle) * 3.32;
    const z = -0.15 - Math.cos(angle) * 1.95;
    const extraRot = EXTRA_ROT[pawnId] ?? 0;
    const m = buildCharacterModel(pawnId);
    m.userData.baseY = 0;
    return {
      home: new THREE.Vector3(x, 0.81, z),
      baseRotY: -angle * 0.42 + extraRot,
      phase: index * 1.13,
      model: m,
    };
  }, [index, pawnId]);

  const targetPos = useMemo(() => {
    if (selected) {
      return new THREE.Vector3(0, 0.81, 1.55);
    }
    return home.clone();
  }, [home, selected]);

  useEffect(() => {
    if (holderRef.current) {
      holderRef.current.position.copy(targetPos);
    }
  }, []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.elapsedTime;
    const lerpSpeed = reducedMotion ? 1 : Math.min(1, dt * 7);

    if (holderRef.current) {
      holderRef.current.position.lerp(targetPos, lerpSpeed);
      const goalRotY = selected ? (EXTRA_ROT[pawnId] ?? 0) : baseRotY;
      if (!reducedMotion) {
        holderRef.current.rotation.y =
          goalRotY + Math.sin(t * 0.7 + phase) * 0.12 + (selected ? Math.sin(t * 1.6) * 0.08 : 0);
      } else {
        holderRef.current.rotation.y = goalRotY;
      }
    }

    if (modelWrapRef.current) {
      const targetScale = selected ? 1.3 : 1.06;
      const s = THREE.MathUtils.lerp(modelWrapRef.current.scale.x, targetScale, lerpSpeed);
      modelWrapRef.current.scale.setScalar(s);
    }

    idleAnimateCharacter(model, pawnId, t, phase, reducedMotion);
  });

  return (
    <group
      ref={holderRef}
      position={[home.x, home.y, home.z]}
      rotation={[0, baseRotY, 0]}
      onClick={(e) => {
        if (e.delta > 6 || !onSelect) return;
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Colored base disc */}
      <mesh position={[0, 0.065, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.58, 0.64, 0.13, 20]} />
        <meshLambertMaterial color={discColor} flatShading />
      </mesh>
      {/* Glowing active ring */}
      <mesh position={[0, 0.14, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.6, 0.035, 6, 20]} />
        <meshLambertMaterial
          color={ringColor}
          emissive={ringColor}
          emissiveIntensity={selected ? 1.15 : 0}
        />
      </mesh>
      <group ref={modelWrapRef} position={[0, 0.13, 0]} scale={1.14}>
        <primitive object={model} />
      </group>
    </group>
  );
}

export function LobbyStage3D({
  selectedPawn,
  activeColor,
  takenColors,
  onSelectPawn,
}: LobbyStage3DProps) {
  const [webglTier] = useState(() => detectWebGLTier());
  const webglOk = webglTier !== 'none';
  const isSoftware = webglTier === 'software';
  const [reducedMotion, setReducedMotion] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const fallback2D = (
    <LobbyStageFallback2D
      selectedPawn={selectedPawn}
      activeColor={activeColor}
      takenColors={takenColors}
      onSelectPawn={onSelectPawn}
    />
  );

  return (
    <div className="pm-stage h-[min(540px,58dvh)] min-h-[340px] sm:min-h-[390px] w-full">
      {webglOk ? (
        <WebGLErrorBoundary fallback={fallback2D}>
          <Canvas
            shadows={isSoftware ? false : 'basic'}
            dpr={isSoftware ? [0.75, 0.85] : [1, 1.5]}
            camera={{ position: [0, 6.7, 12.6], fov: 38, near: 0.1, far: 80 }}
            gl={{
              antialias: !isSoftware,
              powerPreference: 'high-performance',
              failIfMajorPerformanceCaveat: false,
            }}
          >
            <color attach="background" args={['#0b1e3a']} />
            <fog attach="fog" args={['#0b1e3a', 16, 34]} />

            <hemisphereLight args={['#bfd4ff', '#2a1c10', 0.9]} />
            <directionalLight
              position={[8, 14, 9]}
              intensity={1.38}
              color="#fff1d6"
              castShadow={!isSoftware}
              shadow-mapSize-width={512}
              shadow-mapSize-height={512}
              shadow-camera-near={2}
              shadow-camera-far={45}
              shadow-camera-left={-9}
              shadow-camera-right={9}
              shadow-camera-top={9}
              shadow-camera-bottom={-9}
              shadow-bias={-0.0006}
            />
            <directionalLight position={[-10, 7, -9]} intensity={0.6} color="#7fb2ff" />
            {!isSoftware && (
              <pointLight position={[0, 4.4, 3.4]} intensity={24} distance={18} decay={1.8} color="#ffb85c" />
            )}

            <PasarMalamStageBackdrop />
            <StageReadyNotifier onReady={() => setSceneReady(true)} />

            {PAWN_ASSETS.map((pawn, idx) => {
              const isSelected = pawn.id === selectedPawn;
              const takenColor = takenColors[pawn.id];
              return (
                <StageCharacterSlot
                  key={pawn.id}
                  pawnId={pawn.id}
                  index={idx}
                  selected={isSelected}
                  discColor={takenColor ?? '#33415e'}
                  ringColor={isSelected ? activeColor : '#f2b705'}
                  reducedMotion={reducedMotion}
                  onSelect={onSelectPawn ? () => onSelectPawn(pawn.id) : undefined}
                />
              );
            })}

            <OrbitControls
              makeDefault
              target={[0, 1.0, -0.2]}
              enablePan={false}
              enableDamping
              dampingFactor={0.08}
              minDistance={7}
              maxDistance={19}
              minPolarAngle={0.45}
              maxPolarAngle={1.38}
              minAzimuthAngle={-1.15}
              maxAzimuthAngle={1.15}
            />
          </Canvas>
        </WebGLErrorBoundary>
      ) : (
        fallback2D
      )}

      {webglOk && !sceneReady && (
        <div
          className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3.5 bg-gradient-to-b from-[#0d2450] to-[#0b1e3a] px-6 text-center"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center gap-3">
            {LOADING_BULB_COLORS.map((col, idx) => (
              <span
                key={col}
                className="w-3.5 h-3.5 rounded-full animate-pulse"
                style={{
                  backgroundColor: col,
                  boxShadow: `0 0 12px ${col}`,
                  animationDelay: `${idx * 140}ms`,
                }}
              />
            ))}
          </div>
          <div className="font-display font-bold text-[1.2rem] text-[color:var(--cream)]">
            Menyiapkan panggung...
          </div>
          <p className="text-[length:var(--text-sm)] text-[color:var(--muted)]">
            Menyalakan lampu pasar malam dan menata 6 karakter Nusantara
          </p>
        </div>
      )}

      {webglOk && (
        <div className="pm-chip pointer-events-none absolute left-3 bottom-3 z-10 px-3.5 py-1.5 text-[length:var(--text-sm)] text-[color:var(--muted)]">
          Seret untuk memutar panggung 3D
        </div>
      )}
    </div>
  );
}
