import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { ChubbyModel } from '../assets/ChubbyModel';
import { LANDMARK_ASSETS } from '../assets/manifest';
import { DicePlaygroundPets } from './DicePlaygroundPets';

function ChubbyMonas() {
  const flameRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (flameRef.current) {
      const s = 1 + Math.sin(clock.elapsedTime * 3.5) * 0.08;
      flameRef.current.scale.set(s, 1 + Math.cos(clock.elapsedTime * 3.5) * 0.1, s);
    }
  });

  return (
    <group position={[0, 0.42, -0.35]}>
      {/* Base plinth */}
      <RoundedBox args={[1.25, 0.25, 1.25]} radius={0.08} smoothness={3} position={[0, 0.12, 0]} castShadow>
        <meshStandardMaterial color="#F8FAFC" roughness={0.6} />
      </RoundedBox>
      {/* Cup platform */}
      <RoundedBox args={[0.82, 0.2, 0.82]} radius={0.07} smoothness={3} position={[0, 0.34, 0]} castShadow>
        <meshStandardMaterial color="#E2E8F0" roughness={0.6} />
      </RoundedBox>
      {/* Chubby rounded obelisk */}
      <mesh position={[0, 1.15, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.27, 1.45, 16]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.55} />
      </mesh>
      {/* Observation deck */}
      <RoundedBox args={[0.5, 0.12, 0.5]} radius={0.05} smoothness={2} position={[0, 1.88, 0]} castShadow>
        <meshStandardMaterial color="#E2E8F0" roughness={0.5} />
      </RoundedBox>
      {/* Golden Chubby Flame */}
      <mesh ref={flameRef} position={[0, 2.15, 0]} castShadow>
        <coneGeometry args={[0.16, 0.42, 16]} />
        <meshStandardMaterial
          color="#FBBF24"
          emissive="#F59E0B"
          emissiveIntensity={0.45}
          roughness={0.28}
          metalness={0.4}
        />
      </mesh>
    </group>
  );
}

function ChubbyBorobudur() {
  const stupaOffsets: [number, number][] = [
    [-0.26, -0.26],
    [0.26, -0.26],
    [-0.26, 0.26],
    [0.26, 0.26],
  ];

  return (
    <group position={[-2.25, 0.32, 1.15]} rotation={[0, 0.25, 0]}>
      <RoundedBox args={[1.3, 0.22, 1.3]} radius={0.07} smoothness={3} position={[0, 0.11, 0]} castShadow>
        <meshStandardMaterial color="#94A3B8" roughness={0.82} />
      </RoundedBox>
      <RoundedBox args={[0.98, 0.2, 0.98]} radius={0.07} smoothness={3} position={[0, 0.3, 0]} castShadow>
        <meshStandardMaterial color="#CBD5E1" roughness={0.8} />
      </RoundedBox>
      <mesh position={[0, 0.48, 0]} castShadow>
        <cylinderGeometry args={[0.38, 0.44, 0.18, 16]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.78} />
      </mesh>
      {/* Main Stupa */}
      <mesh position={[0, 0.72, 0]} castShadow>
        <sphereGeometry args={[0.2, 14, 14]} />
        <meshStandardMaterial color="#64748B" roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.95, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.06, 0.2, 10]} />
        <meshStandardMaterial color="#64748B" roughness={0.75} />
      </mesh>
      {stupaOffsets.map(([sx, sz], i) => (
        <mesh key={i} position={[sx, 0.45, sz]} castShadow>
          <sphereGeometry args={[0.09, 10, 10]} />
          <meshStandardMaterial color="#64748B" roughness={0.78} />
        </mesh>
      ))}
    </group>
  );
}

function ChubbyPuraGate() {
  return (
    <group position={[2.25, 0.32, 1.15]} rotation={[0, -0.35, 0]}>
      <RoundedBox args={[1.1, 0.16, 0.55]} radius={0.06} smoothness={2} position={[0, 0.08, 0]} castShadow>
        <meshStandardMaterial color="#B45309" roughness={0.78} />
      </RoundedBox>
      {[-0.3, 0.3].map((px, i) => (
        <group key={i} position={[px, 0, 0]}>
          <RoundedBox args={[0.28, 0.72, 0.32]} radius={0.07} smoothness={2} position={[0, 0.48, 0]} castShadow>
            <meshStandardMaterial color="#D97706" roughness={0.72} />
          </RoundedBox>
          <RoundedBox args={[0.2, 0.24, 0.24]} radius={0.05} smoothness={2} position={[0, 0.92, 0]} castShadow>
            <meshStandardMaterial color="#F59E0B" roughness={0.68} />
          </RoundedBox>
        </group>
      ))}
    </group>
  );
}

function ChubbyPalmTree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.38, 0]} rotation={[0.08, 0, 0.06]} castShadow>
        <cylinderGeometry args={[0.07, 0.12, 0.78, 10]} />
        <meshStandardMaterial color="#92400E" roughness={0.85} />
      </mesh>
      {[0, 1, 2, 3].map((i) => {
        const ang = (i * Math.PI) / 2 + 0.3;
        return (
          <mesh
            key={i}
            position={[Math.cos(ang) * 0.22, 0.76, Math.sin(ang) * 0.22]}
            scale={[1.2, 0.65, 1.2]}
            castShadow
          >
            <sphereGeometry args={[0.22, 10, 10]} />
            <meshStandardMaterial color="#22C55E" roughness={0.72} />
          </mesh>
        );
      })}
      <mesh position={[0, 0.84, 0]} castShadow>
        <sphereGeometry args={[0.18, 10, 10]} />
        <meshStandardMaterial color="#4ADE80" roughness={0.7} />
      </mesh>
    </group>
  );
}

function DriftingClouds() {
  const groupRef = useRef<THREE.Group>(null);
  const clouds = useMemo(
    () => [
      { pos: [-8.5, 4.2, -5.5] as [number, number, number], s: 1.1 },
      { pos: [8.8, 4.6, -4.2] as [number, number, number], s: 0.95 },
      { pos: [-7.2, 4.4, 6.8] as [number, number, number], s: 0.85 },
      { pos: [7.8, 4.0, 6.2] as [number, number, number], s: 1.05 },
    ],
    []
  );

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    groupRef.current.children.forEach((child, i) => {
      const base = clouds[i];
      child.position.x = base.pos[0] + Math.sin(clock.elapsedTime * 0.2 + i * 1.7) * 0.9;
      child.position.y = base.pos[1] + Math.cos(clock.elapsedTime * 0.5 + i) * 0.14;
    });
  });

  return (
    <group ref={groupRef}>
      {clouds.map((c, idx) => (
        <group key={idx} position={c.pos} scale={c.s}>
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[0.55, 12, 12]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.9} />
          </mesh>
          <mesh position={[-0.45, -0.08, 0.05]}>
            <sphereGeometry args={[0.4, 10, 10]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.9} />
          </mesh>
          <mesh position={[0.45, -0.08, -0.05]}>
            <sphereGeometry args={[0.42, 10, 10]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function NusantaraIsland({ diceAnimating = false }: { diceAnimating?: boolean }) {
  const oceanRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (oceanRef.current) {
      oceanRef.current.position.y = -0.34 + Math.sin(clock.elapsedTime * 1.2) * 0.025;
    }
  });

  return (
    <group>
      {/* Tropical Turquoise Sea */}
      <mesh ref={oceanRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.34, 0]} receiveShadow>
        <circleGeometry args={[36, 48]} />
        <meshStandardMaterial color="#38BDF8" roughness={0.35} metalness={0.08} />
      </mesh>

      {/* Center Sandy Beach Plate */}
      <RoundedBox args={[8.6, 0.24, 8.6]} radius={0.12} smoothness={3} position={[0, 0.14, 0]} receiveShadow>
        <meshStandardMaterial color="#FEF08A" roughness={0.85} />
      </RoundedBox>

      {/* Lush Chubby Green Island Tiers */}
      <RoundedBox args={[7.4, 0.26, 7.4]} radius={0.14} smoothness={3} position={[0, 0.26, 0]} receiveShadow>
        <meshStandardMaterial color="#4ADE80" roughness={0.8} />
      </RoundedBox>
      <RoundedBox args={[5.2, 0.22, 4.6]} radius={0.12} smoothness={3} position={[0, 0.36, -0.4]} receiveShadow>
        <meshStandardMaterial color="#22C55E" roughness={0.78} />
      </RoundedBox>

      {/* Indonesian Landmarks (Hybrid GLB + Procedural Fallback) */}
      <ChubbyModel glbUrl={LANDMARK_ASSETS.monas.glbUrl} fallback={<ChubbyMonas />} />
      <ChubbyModel glbUrl={LANDMARK_ASSETS.borobudur.glbUrl} fallback={<ChubbyBorobudur />} />
      <ChubbyModel glbUrl={LANDMARK_ASSETS.pura.glbUrl} fallback={<ChubbyPuraGate />} />

      {/* Decorative Chubby Coconut Palms */}
      <ChubbyPalmTree position={[-2.7, 0.32, -2.2]} scale={1.05} />
      <ChubbyPalmTree position={[2.7, 0.32, -2.1]} scale={0.95} />
      <ChubbyPalmTree position={[-2.9, 0.32, 0.1]} scale={0.85} />
      <ChubbyPalmTree position={[2.8, 0.32, 0.2]} scale={0.9} />

      {/* Chance & Community Card Stacks */}
      <group position={[-1.4, 0.42, -1.6]} rotation={[0, 0.22, 0]}>
        <RoundedBox args={[1.15, 0.16, 0.78]} radius={0.05} smoothness={2} castShadow>
          <meshStandardMaterial color="#FB923C" roughness={0.6} />
        </RoundedBox>
        <RoundedBox args={[1.1, 0.06, 0.72]} radius={0.03} smoothness={2} position={[0, 0.1, 0]}>
          <meshStandardMaterial color="#FED7AA" roughness={0.55} />
        </RoundedBox>
      </group>
      <group position={[1.4, 0.42, -1.6]} rotation={[0, -0.22, 0]}>
        <RoundedBox args={[1.15, 0.16, 0.78]} radius={0.05} smoothness={2} castShadow>
          <meshStandardMaterial color="#0EA5E9" roughness={0.6} />
        </RoundedBox>
        <RoundedBox args={[1.1, 0.06, 0.72]} radius={0.03} smoothness={2} position={[0, 0.1, 0]}>
          <meshStandardMaterial color="#BAE6FD" roughness={0.55} />
        </RoundedBox>
      </group>

      <DicePlaygroundPets diceAnimating={diceAnimating} />
      <DriftingClouds />
    </group>
  );
}
