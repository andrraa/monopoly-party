import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import type { GameState } from '@shared/types/game';
import { BuildingsLayer } from './BuildingsLayer';
import { ChubbyPawns } from './ChubbyPawns';
import { Dice3D } from './Dice3D';
import { EffectsLayer } from './EffectsLayer';
import { IndonesiaBoard } from './IndonesiaBoard';
import { NusantaraIsland } from './NusantaraIsland';

export type CameraPreset = 'diorama' | 'follow' | 'top';

const DPR_HD: [number, number] = [1, 1.75];
const DPR_LOW: [number, number] = [1, 1.15];
const GL_HD = { antialias: true, powerPreference: 'high-performance' as const };
const GL_LOW = { antialias: false, powerPreference: 'high-performance' as const };
const INITIAL_CAMERA = { position: [0, 12.2, 11.4] as [number, number, number], fov: 42, near: 0.5, far: 80 };
const BG_ARGS: [string] = ['#7DD3FC'];
const FOG_ARGS: [string, number, number] = ['#7DD3FC', 22, 42];
const HEMI_ARGS: [string, string, number] = ['#E0F2FE', '#FDE68A', 0.85];
const DIORAMA_CAM_POS = new THREE.Vector3(0, 12.2, 11.4);
const DIORAMA_TARGET_POS = new THREE.Vector3(0, 0.2, 0.2);

function DiceTrayAnchorProjector({
  anchorRef,
}: {
  anchorRef?: React.RefObject<HTMLDivElement | null>;
}) {
  const projVecRef = useRef(new THREE.Vector3());

  useFrame(({ camera, size }) => {
    const el = anchorRef?.current;
    if (!el || size.width === 0 || size.height === 0) return;

    projVecRef.current.set(0, 0.42, 3.12);
    projVecRef.current.project(camera);

    const rawX = (projVecRef.current.x * 0.5 + 0.5) * size.width;
    const rawY = (-projVecRef.current.y * 0.5 + 0.5) * size.height;

    const x = Math.max(92, Math.min(size.width - 104, rawX));
    const y = Math.max(58, Math.min(size.height - 56, rawY));

    el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -50%)`;
  });

  return null;
}

function CameraRig({
  preset,
  diceAnimating,
  pawnAnimating,
  activePawnPosRef,
}: {
  preset: CameraPreset;
  diceAnimating: boolean;
  pawnAnimating: boolean;
  activePawnPosRef: React.MutableRefObject<THREE.Vector3>;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const isMountedRef = useRef(false);
  const targetVecRef = useRef(new THREE.Vector3());
  const desiredCamRef = useRef(new THREE.Vector3());
  const wasWalkingRef = useRef(false);
  const returnDelayRef = useRef(0);
  const returningToDioramaRef = useRef(false);

  useEffect(() => {
    if (!isMountedRef.current) {
      isMountedRef.current = true;
      if (controlsRef.current) {
        controlsRef.current.target.copy(DIORAMA_TARGET_POS);
        controlsRef.current.update();
      }
      return;
    }
    returningToDioramaRef.current = false;
    returnDelayRef.current = 0;
    if (!controlsRef.current) return;
    if (preset === 'diorama') {
      camera.position.copy(DIORAMA_CAM_POS);
      controlsRef.current.target.copy(DIORAMA_TARGET_POS);
      controlsRef.current.update();
    } else if (preset === 'top') {
      camera.position.set(0, 16.5, 2.2);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  }, [preset, camera]);

  useFrame((_, delta) => {
    if (!controlsRef.current) return;
    const dt = Math.min(delta, 0.05);
    const pawnPos = activePawnPosRef.current;

    if (preset === 'diorama') {
      if (pawnAnimating) {
        wasWalkingRef.current = true;
        returningToDioramaRef.current = false;
        returnDelayRef.current = 0;

        targetVecRef.current.set(pawnPos.x * 0.82, 0.45, pawnPos.z * 0.82);
        desiredCamRef.current.set(pawnPos.x * 0.65, 8.2, pawnPos.z * 0.65 + 6.4);
        controlsRef.current.target.lerp(targetVecRef.current, 0.09);
        camera.position.lerp(desiredCamRef.current, 0.075);
      } else {
        if (wasWalkingRef.current) {
          wasWalkingRef.current = false;
          returnDelayRef.current = 0.45;
        }
        if (returnDelayRef.current > 0) {
          returnDelayRef.current = Math.max(0, returnDelayRef.current - dt);
          if (returnDelayRef.current === 0) {
            returningToDioramaRef.current = true;
          }
        }
        if (returningToDioramaRef.current) {
          controlsRef.current.target.lerp(DIORAMA_TARGET_POS, 0.07);
          camera.position.lerp(DIORAMA_CAM_POS, 0.065);
          if (
            camera.position.distanceTo(DIORAMA_CAM_POS) < 0.08 &&
            controlsRef.current.target.distanceTo(DIORAMA_TARGET_POS) < 0.05
          ) {
            camera.position.copy(DIORAMA_CAM_POS);
            controlsRef.current.target.copy(DIORAMA_TARGET_POS);
            returningToDioramaRef.current = false;
          }
        }
      }
      return;
    }

    if (preset === 'follow' && !diceAnimating) {
      targetVecRef.current.set(pawnPos.x * 0.72, 0.4, pawnPos.z * 0.72);
      desiredCamRef.current.set(pawnPos.x * 0.68, 8.8, pawnPos.z * 0.68 + 6.6);
      controlsRef.current.target.lerp(targetVecRef.current, 0.08);
      camera.position.lerp(desiredCamRef.current, 0.06);
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={6.5}
      maxDistance={23}
      maxPolarAngle={Math.PI / 2.25}
      minPolarAngle={0.18}
      onStart={() => {
        returningToDioramaRef.current = false;
        returnDelayRef.current = 0;
      }}
    />
  );
}

interface GameCanvasProps {
  gameState: GameState;
  cameraPreset: CameraPreset;
  lowQuality: boolean;
  rollSeq: number;
  rollPower: number;
  diceAnimating: boolean;
  pawnAnimating: boolean;
  rollAnchorRef?: React.RefObject<HTMLDivElement | null>;
  onSelectTile: (tileIndex: number) => void;
  onDiceComplete?: () => void;
  onPawnAnimatingChange?: (animating: boolean) => void;
  onPawnPassedGo?: (playerId: string) => void;
}

export function GameCanvas({
  gameState,
  cameraPreset,
  lowQuality,
  rollSeq,
  rollPower,
  diceAnimating,
  pawnAnimating,
  rollAnchorRef,
  onSelectTile,
  onDiceComplete,
  onPawnAnimatingChange,
  onPawnPassedGo,
}: GameCanvasProps) {
  const activePawnPosRef = useRef(new THREE.Vector3(5.55, 0.2, 5.55));

  return (
    <div className="absolute inset-0 w-full h-full">
      <Canvas
        shadows={!lowQuality}
        dpr={lowQuality ? DPR_LOW : DPR_HD}
        camera={INITIAL_CAMERA}
        gl={lowQuality ? GL_LOW : GL_HD}
      >
        <color attach="background" args={BG_ARGS} />
        <fog attach="fog" args={FOG_ARGS} />

        <hemisphereLight args={HEMI_ARGS} />
        <directionalLight
          position={[9, 15, 8]}
          intensity={1.35}
          color="#FFF7ED"
          castShadow={!lowQuality}
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-near={2}
          shadow-camera-far={36}
          shadow-camera-left={-9}
          shadow-camera-right={9}
          shadow-camera-top={9}
          shadow-camera-bottom={-9}
          shadow-bias={-0.0005}
        />
        <directionalLight position={[-8, 6, -8]} intensity={0.35} color="#BAE6FD" />

        <NusantaraIsland diceAnimating={diceAnimating} />
        <IndonesiaBoard gameState={gameState} onSelectTile={onSelectTile} />
        <BuildingsLayer gameState={gameState} />
        <ChubbyPawns
          gameState={gameState}
          diceAnimating={diceAnimating}
          activePawnPosRef={activePawnPosRef}
          onPawnAnimatingChange={onPawnAnimatingChange}
          onPawnPassedGo={onPawnPassedGo}
        />
        <Dice3D
          lastDice={gameState.lastDice}
          rollSeq={rollSeq}
          rollPower={rollPower}
          onRollComplete={onDiceComplete}
        />
        <EffectsLayer phase={gameState.phase} />

        <CameraRig
          preset={cameraPreset}
          diceAnimating={diceAnimating}
          pawnAnimating={pawnAnimating}
          activePawnPosRef={activePawnPosRef}
        />
        <DiceTrayAnchorProjector anchorRef={rollAnchorRef} />
      </Canvas>
    </div>
  );
}
