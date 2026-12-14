import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import type { GameState } from '@shared/types/game';
import { detectWebGLTier } from '../ui/PasarMalamArt';
import { BoardFallback2D, WebGLErrorBoundary } from '../ui/PasarMalamFallback2D';
import { BuildingsLayer } from './BuildingsLayer';
import { ChubbyPawns } from './ChubbyPawns';
import { Dice3D } from './Dice3D';
import { EffectsLayer } from './EffectsLayer';
import { IndonesiaBoard } from './IndonesiaBoard';
import { NusantaraIsland } from './NusantaraIsland';

export type CameraPreset = 'diorama' | 'follow' | 'top';

const DPR_HD: [number, number] = [1, 1.5];
const DPR_LOW: [number, number] = [0.8, 1];
const DPR_SW: [number, number] = [0.65, 0.72];
const GL_HD = {
  antialias: true,
  powerPreference: 'high-performance' as const,
  failIfMajorPerformanceCaveat: false,
};
const GL_LOW = {
  antialias: false,
  powerPreference: 'high-performance' as const,
  failIfMajorPerformanceCaveat: false,
};
const INITIAL_CAMERA = { position: [0, 13.8, 13.6] as [number, number, number], fov: 38, near: 0.5, far: 120 };
const BG_ARGS: [string] = ['#0b1e3a'];
const FOG_ARGS: [string, number, number] = ['#0b1e3a', 30, 62];
const HEMI_ARGS: [string, string, number] = ['#bfd4ff', '#2a1c10', 0.85];
const DIORAMA_TARGET_POS = new THREE.Vector3(0, 0.25, -0.35);
const TOP_TARGET_POS = new THREE.Vector3(0, 0.25, 0.35);

function getPresetTargetPos(preset: CameraPreset): THREE.Vector3 {
  return preset === 'top' ? TOP_TARGET_POS : DIORAMA_TARGET_POS;
}

function computeBoardFitDistance(aspect: number, preset: CameraPreset): number {
  const safeAspect = Math.max(0.52, Math.min(aspect, 1.9));
  const tanHalfV = Math.tan((19 * Math.PI) / 180);
  const tanHalfH = tanHalfV * safeAspect;
  if (preset === 'top') {
    // Fit entire board + outer ownership bands + flags with clearance for top/bottom floating UI chips
    const neededH = 9.4 / tanHalfH;
    const neededV = 8.9 / tanHalfV;
    return Math.max(24.5, Math.min(Math.max(neededH, neededV), 42));
  }
  // Diorama: fit full board + all 4 perimeter stalls & festival lights cleanly without cropping on desktop or mobile
  const neededH = 10.6 / tanHalfH;
  const neededV = 8.4 / tanHalfV;
  return Math.max(23.2, Math.min(Math.max(neededH, neededV), 44));
}

function getPresetCameraPos(aspect: number, preset: CameraPreset): THREE.Vector3 {
  const dist = computeBoardFitDistance(aspect, preset);
  const target = getPresetTargetPos(preset);
  if (preset === 'top') {
    const el = 1.44;
    return new THREE.Vector3(target.x, Math.sin(el) * dist + target.y, Math.cos(el) * dist + target.z);
  }
  const el = 0.78;
  return new THREE.Vector3(target.x, Math.sin(el) * dist + target.y, Math.cos(el) * dist + target.z);
}

function CameraRig({
  preset,
  resetSeq,
  diceAnimating,
  pawnAnimating,
  activePawnPosRef,
}: {
  preset: CameraPreset;
  resetSeq: number;
  diceAnimating: boolean;
  pawnAnimating: boolean;
  activePawnPosRef: React.MutableRefObject<THREE.Vector3>;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const targetVecRef = useRef(new THREE.Vector3());
  const desiredCamRef = useRef(new THREE.Vector3());
  const transitionGoalPosRef = useRef<THREE.Vector3 | null>(null);
  const transitionGoalTargetRef = useRef<THREE.Vector3 | null>(null);
  const wasWalkingRef = useRef(false);
  const returnDelayRef = useRef(0);
  const returningToDioramaRef = useRef(false);
  const mountedRef = useRef(false);

  const aspect = size.width > 0 && size.height > 0 ? size.width / size.height : 1.25;

  useEffect(() => {
    const effectivePreset = preset === 'follow' ? 'diorama' : preset;
    const goalPos = getPresetCameraPos(aspect, effectivePreset);
    const goalTarget = getPresetTargetPos(effectivePreset);
    if (!mountedRef.current) {
      mountedRef.current = true;
      camera.position.copy(goalPos);
      if (controlsRef.current) {
        controlsRef.current.target.copy(goalTarget);
        controlsRef.current.update();
      }
      return;
    }

    returningToDioramaRef.current = false;
    returnDelayRef.current = 0;
    transitionGoalPosRef.current = goalPos;
    transitionGoalTargetRef.current = goalTarget.clone();
  }, [preset, resetSeq, aspect, camera]);

  useFrame((_, delta) => {
    if (!controlsRef.current) return;
    const dt = Math.min(delta, 0.05);
    const pawnPos = activePawnPosRef.current;

    // Smooth camera preset / reset glide
    if (transitionGoalPosRef.current && transitionGoalTargetRef.current) {
      const k = Math.min(1, dt * 8);
      camera.position.lerp(transitionGoalPosRef.current, k);
      controlsRef.current.target.lerp(transitionGoalTargetRef.current, k);
      controlsRef.current.update();
      if (
        camera.position.distanceTo(transitionGoalPosRef.current) < 0.06 &&
        controlsRef.current.target.distanceTo(transitionGoalTargetRef.current) < 0.04
      ) {
        camera.position.copy(transitionGoalPosRef.current);
        controlsRef.current.target.copy(transitionGoalTargetRef.current);
        transitionGoalPosRef.current = null;
        transitionGoalTargetRef.current = null;
        controlsRef.current.update();
      }
      return;
    }

    if (preset === 'diorama') {
      if (pawnAnimating) {
        wasWalkingRef.current = true;
        returningToDioramaRef.current = false;
        returnDelayRef.current = 0;

        const targetAlpha = 1 - Math.exp(-5.5 * dt);
        const camAlpha = 1 - Math.exp(-4.5 * dt);
        targetVecRef.current.set(pawnPos.x * 0.72, 0.45, pawnPos.z * 0.72);
        desiredCamRef.current.set(pawnPos.x * 0.58, 9.6, pawnPos.z * 0.58 + 7.6);
        controlsRef.current.target.lerp(targetVecRef.current, targetAlpha);
        camera.position.lerp(desiredCamRef.current, camAlpha);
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
          const homePos = getPresetCameraPos(aspect, 'diorama');
          const returnAlpha = 1 - Math.exp(-4.8 * dt);
          controlsRef.current.target.lerp(DIORAMA_TARGET_POS, returnAlpha);
          camera.position.lerp(homePos, returnAlpha);
          if (
            camera.position.distanceTo(homePos) < 0.08 &&
            controlsRef.current.target.distanceTo(DIORAMA_TARGET_POS) < 0.05
          ) {
            camera.position.copy(homePos);
            controlsRef.current.target.copy(DIORAMA_TARGET_POS);
            returningToDioramaRef.current = false;
          }
        }
      }
      return;
    }

    if (preset === 'follow' && !diceAnimating) {
      const targetAlpha = 1 - Math.exp(-5.5 * dt);
      const camAlpha = 1 - Math.exp(-4.2 * dt);
      targetVecRef.current.set(pawnPos.x * 0.72, 0.4, pawnPos.z * 0.72);
      desiredCamRef.current.set(pawnPos.x * 0.68, 9.2, pawnPos.z * 0.68 + 7.2);
      controlsRef.current.target.lerp(targetVecRef.current, targetAlpha);
      camera.position.lerp(desiredCamRef.current, camAlpha);
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={8.5}
      maxDistance={46}
      maxPolarAngle={Math.PI / 2.2}
      minPolarAngle={0.14}
      onStart={() => {
        transitionGoalPosRef.current = null;
        transitionGoalTargetRef.current = null;
        returningToDioramaRef.current = false;
        returnDelayRef.current = 0;
      }}
    />
  );
}

interface GameCanvasProps {
  gameState: GameState;
  cameraPreset: CameraPreset;
  cameraResetSeq: number;
  lowQuality: boolean;
  rollSeq: number;
  rollPower: number;
  diceAnimating: boolean;
  pawnAnimating: boolean;
  onSelectTile: (tileIndex: number) => void;
  onDiceComplete?: () => void;
  onPawnAnimatingChange?: (animating: boolean) => void;
  onPawnPassedGo?: (playerId: string) => void;
}

export function GameCanvas({
  gameState,
  cameraPreset,
  cameraResetSeq,
  lowQuality,
  rollSeq,
  rollPower,
  diceAnimating,
  pawnAnimating,
  onSelectTile,
  onDiceComplete,
  onPawnAnimatingChange,
  onPawnPassedGo,
}: GameCanvasProps) {
  const activePawnPosRef = useRef(new THREE.Vector3(5.55, 0.2, 5.55));
  const [webglTier] = useState(() => detectWebGLTier());
  const webglOk = webglTier !== 'none';
  const isSoftware = webglTier === 'software';
  const effectiveLow = lowQuality || isSoftware;
  const onDiceCompleteRef = useRef(onDiceComplete);
  onDiceCompleteRef.current = onDiceComplete;

  useEffect(() => {
    if (webglOk || rollSeq === 0) return;
    const timer = window.setTimeout(() => {
      onDiceCompleteRef.current?.();
    }, 320);
    return () => clearTimeout(timer);
  }, [webglOk, rollSeq]);

  const fallback2D = (
    <div className="absolute inset-0 w-full h-full bg-[#0b1e3a]">
      <BoardFallback2D gameState={gameState} onSelectTile={onSelectTile} />
    </div>
  );

  if (!webglOk) {
    return fallback2D;
  }

  return (
    <div className="absolute inset-0 w-full h-full">
      <WebGLErrorBoundary fallback={fallback2D}>
        <Canvas
          shadows={effectiveLow ? false : 'basic'}
          dpr={isSoftware ? DPR_SW : lowQuality ? DPR_LOW : DPR_HD}
          camera={INITIAL_CAMERA}
          gl={effectiveLow ? GL_LOW : GL_HD}
        >
          <color attach="background" args={BG_ARGS} />
          <fog attach="fog" args={FOG_ARGS} />

          <hemisphereLight args={HEMI_ARGS} />
          <directionalLight
            position={[9, 16, 9]}
            intensity={1.38}
            color="#fff1d6"
            castShadow={!effectiveLow}
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
            shadow-camera-near={2}
            shadow-camera-far={45}
            shadow-camera-left={-11}
            shadow-camera-right={11}
            shadow-camera-top={11}
            shadow-camera-bottom={-11}
            shadow-bias={-0.0006}
          />
          <directionalLight position={[-10, 7, -9]} intensity={0.55} color="#7fb2ff" />

          <NusantaraIsland diceAnimating={diceAnimating} />
          <IndonesiaBoard gameState={gameState} onSelectTile={onSelectTile} />
          <BuildingsLayer gameState={gameState} />
          <ChubbyPawns
            gameState={gameState}
            diceAnimating={diceAnimating}
            isTopDown={cameraPreset === 'top'}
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
            resetSeq={cameraResetSeq}
            diceAnimating={diceAnimating}
            pawnAnimating={pawnAnimating}
            activePawnPosRef={activePawnPosRef}
          />
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
}
