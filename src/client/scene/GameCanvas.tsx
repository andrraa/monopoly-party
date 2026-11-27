import { useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import type { GameState } from '@shared/types/game';
import { getPawnWorldPosition } from './boardCoords';
import { BuildingsLayer } from './BuildingsLayer';
import { ChubbyPawns } from './ChubbyPawns';
import { Dice3D } from './Dice3D';
import { EffectsLayer } from './EffectsLayer';
import { IndonesiaBoard } from './IndonesiaBoard';
import { NusantaraIsland } from './NusantaraIsland';

export type CameraPreset = 'diorama' | 'follow' | 'top';

function CameraRig({
  preset,
  gameState,
}: {
  preset: CameraPreset;
  gameState: GameState;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const prevPreset = useRef<CameraPreset>(preset);

  useFrame(() => {
    if (!controlsRef.current) return;

    const current = gameState.players[gameState.currentPlayerIndex];
    if (preset === 'follow' && current && !current.bankrupt) {
      const [px, , pz] = getPawnWorldPosition(current.position, 0, current.inJail);
      const targetVec = new THREE.Vector3(px * 0.45, 0.3, pz * 0.45);
      controlsRef.current.target.lerp(targetVec, 0.08);
      const desiredCam = new THREE.Vector3(px * 0.8 + 4.5, 9.5, pz * 0.8 + 6.5);
      camera.position.lerp(desiredCam, 0.05);
    } else if (prevPreset.current !== preset) {
      if (preset === 'diorama') {
        camera.position.set(0, 12.2, 11.4);
        controlsRef.current.target.set(0, 0.2, 0.2);
      } else if (preset === 'top') {
        camera.position.set(0, 16.5, 2.2);
        controlsRef.current.target.set(0, 0, 0);
      }
    }
    prevPreset.current = preset;
    controlsRef.current.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.08}
      minDistance={6.5}
      maxDistance={23}
      maxPolarAngle={Math.PI / 2.25}
      minPolarAngle={0.18}
    />
  );
}

interface GameCanvasProps {
  gameState: GameState;
  cameraPreset: CameraPreset;
  lowQuality: boolean;
  onSelectTile: (tileIndex: number) => void;
  onPawnAnimatingChange?: (animating: boolean) => void;
}

export function GameCanvas({
  gameState,
  cameraPreset,
  lowQuality,
  onSelectTile,
  onPawnAnimatingChange,
}: GameCanvasProps) {
  return (
    <div className="absolute inset-0 w-full h-full">
      <Canvas
        shadows={!lowQuality}
        dpr={lowQuality ? [1, 1.15] : [1, 1.75]}
        camera={{ position: [0, 12.2, 11.4], fov: 42, near: 0.5, far: 80 }}
        gl={{ antialias: !lowQuality, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#7DD3FC']} />
        <fog attach="fog" args={['#7DD3FC', 22, 42]} />

        <hemisphereLight args={['#E0F2FE', '#FDE68A', 0.85]} />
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

        <NusantaraIsland />
        <IndonesiaBoard gameState={gameState} onSelectTile={onSelectTile} />
        <BuildingsLayer gameState={gameState} />
        <ChubbyPawns gameState={gameState} onPawnAnimatingChange={onPawnAnimatingChange} />
        <Dice3D lastDice={gameState.lastDice} turnCount={gameState.turnCount} />
        <EffectsLayer phase={gameState.phase} />

        <CameraRig preset={cameraPreset} gameState={gameState} />
      </Canvas>
    </div>
  );
}
