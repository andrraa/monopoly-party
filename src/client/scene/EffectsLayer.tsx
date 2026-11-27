import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { GamePhase } from '@shared/types/game';

const PARTICLE_COUNT = 28;

export function EffectsLayer({ phase }: { phase: GamePhase }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const particles = useMemo(
    () =>
      Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
        x: ((i % 7) - 3) * 1.4,
        y: 2 + (i % 5) * 0.8,
        z: (Math.floor(i / 7) - 2) * 1.4,
        speed: 1.1 + (i % 4) * 0.35,
        phaseOffset: i * 0.6,
      })),
    []
  );

  useEffect(() => {
    if (!meshRef.current) return;
    const palette = ['#FACC15', '#EF4444', '#38BDF8', '#22C55E', '#EC4899'];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      meshRef.current.setColorAt(i, new THREE.Color(palette[i % palette.length]));
    }
    if (meshRef.current.instanceColor) {
      meshRef.current.instanceColor.needsUpdate = true;
    }
  }, []);

  useFrame(({ clock }) => {
    if (!meshRef.current || phase !== 'GAME_OVER') return;
    const t = clock.elapsedTime;
    particles.forEach((p, i) => {
      const y = ((p.y - t * p.speed) % 4.5 + 4.5) % 4.5 + 0.5;
      dummy.position.set(
        p.x + Math.sin(t * 2 + p.phaseOffset) * 0.35,
        y,
        p.z + Math.cos(t * 1.8 + p.phaseOffset) * 0.35
      );
      dummy.rotation.set(t * 2 + i, t * 3, i);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(i, dummy.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  if (phase !== 'GAME_OVER') return null;

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, PARTICLE_COUNT]}>
      <boxGeometry args={[0.16, 0.16, 0.04]} />
      <meshStandardMaterial roughness={0.4} />
    </instancedMesh>
  );
}
