import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

function CutePetEyes({ y, z, spread = 0.065 }: { y: number; z: number; spread?: number }) {
  return (
    <group>
      {[-spread, spread].map((ex, i) => (
        <group key={i} position={[ex, y, z]}>
          <mesh>
            <sphereGeometry args={[0.028, 8, 8]} />
            <meshStandardMaterial color="#0F172A" roughness={0.2} />
          </mesh>
          <mesh position={[0.008, 0.01, 0.02]}>
            <sphereGeometry args={[0.009, 6, 6]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function ChubbyPlayingCat({ excited }: { excited: boolean }) {
  const catRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Group>(null);
  const pawRef = useRef<THREE.Mesh>(null);
  const yarnRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const speed = excited ? 9 : 2.6;
    if (catRef.current) {
      const hop = excited ? Math.abs(Math.sin(t * 7)) * 0.14 : Math.sin(t * 2) * 0.012;
      catRef.current.position.y = hop;
      catRef.current.rotation.z = excited ? Math.sin(t * 7) * 0.08 : Math.sin(t * 1.5) * 0.03;
    }
    if (tailRef.current) {
      tailRef.current.rotation.z = Math.sin(t * speed) * 0.45;
    }
    if (pawRef.current) {
      pawRef.current.position.y = 0.18 + Math.max(0, Math.sin(t * 4.2)) * 0.1;
      pawRef.current.rotation.x = -0.3 + Math.sin(t * 4.2) * 0.35;
    }
    if (yarnRef.current) {
      yarnRef.current.position.x = 0.24 + Math.sin(t * 2.1) * 0.09;
      yarnRef.current.rotation.z -= 0.04;
    }
  });

  return (
    <group position={[-1.34, 0.05, 0.1]} rotation={[0, 0.62, 0]} scale={0.92}>
      <group ref={catRef}>
        {/* Plump orange-cream cat body */}
        <mesh position={[0, 0.22, 0]} scale={[1.08, 0.95, 1.18]} castShadow>
          <sphereGeometry args={[0.22, 14, 14]} />
          <meshStandardMaterial color="#FB923C" roughness={0.68} />
        </mesh>
        {/* Cream belly */}
        <mesh position={[0, 0.2, 0.13]} scale={[0.72, 0.72, 0.55]}>
          <sphereGeometry args={[0.17, 12, 12]} />
          <meshStandardMaterial color="#FFF7ED" roughness={0.72} />
        </mesh>
        {/* Chubby head */}
        <mesh position={[0, 0.48, 0.07]} scale={[1.08, 0.96, 1]} castShadow>
          <sphereGeometry args={[0.19, 14, 14]} />
          <meshStandardMaterial color="#FDBA74" roughness={0.65} />
        </mesh>
        {/* Cat ears */}
        {[-0.12, 0.12].map((ex, i) => (
          <group key={i} position={[ex, 0.64, 0.06]} rotation={[0, 0, ex < 0 ? 0.28 : -0.28]}>
            <mesh castShadow>
              <coneGeometry args={[0.07, 0.13, 10]} />
              <meshStandardMaterial color="#FB923C" roughness={0.68} />
            </mesh>
            <mesh position={[0, -0.01, 0.025]} scale={0.55}>
              <coneGeometry args={[0.06, 0.1, 8]} />
              <meshStandardMaterial color="#FDA4AF" roughness={0.65} />
            </mesh>
          </group>
        ))}
        {/* Cute eyes & pink nose */}
        <CutePetEyes y={0.5} z={0.23} spread={0.07} />
        <mesh position={[0, 0.45, 0.26]}>
          <sphereGeometry args={[0.024, 8, 8]} />
          <meshStandardMaterial color="#F472B6" roughness={0.45} />
        </mesh>
        {/* Batting front paw */}
        <mesh ref={pawRef} position={[0.12, 0.18, 0.24]} castShadow>
          <capsuleGeometry args={[0.045, 0.08, 6, 8]} />
          <meshStandardMaterial color="#FFF7ED" roughness={0.65} />
        </mesh>
        {/* Wagging curved tail */}
        <group ref={tailRef} position={[0, 0.22, -0.2]}>
          <mesh position={[0, 0.14, -0.07]} rotation={[-0.45, 0, 0]} castShadow>
            <capsuleGeometry args={[0.042, 0.2, 6, 8]} />
            <meshStandardMaterial color="#F97316" roughness={0.65} />
          </mesh>
        </group>
      </group>

      {/* Playful pink yarn ball */}
      <mesh ref={yarnRef} position={[0.24, 0.085, 0.34]} castShadow>
        <sphereGeometry args={[0.085, 12, 12]} />
        <meshStandardMaterial color="#F472B6" roughness={0.75} />
      </mesh>
    </group>
  );
}

function ChubbyPlayingDog({ excited }: { excited: boolean }) {
  const dogRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const wagSpeed = excited ? 14 : 5.5;
    if (dogRef.current) {
      const bounce = excited
        ? Math.abs(Math.sin(t * 7.8 + 0.8)) * 0.16
        : Math.abs(Math.sin(t * 2.4)) * 0.025;
      dogRef.current.position.y = bounce;
    }
    if (headRef.current) {
      headRef.current.rotation.z = Math.sin(t * (excited ? 6 : 1.8)) * 0.12;
    }
    if (tailRef.current) {
      tailRef.current.rotation.z = Math.sin(t * wagSpeed) * 0.55;
    }
  });

  return (
    <group position={[1.34, 0.05, 0.1]} rotation={[0, -0.62, 0]} scale={0.92}>
      <group ref={dogRef}>
        {/* Plump caramel Shiba/Corgi body */}
        <mesh position={[0, 0.22, 0]} scale={[1.1, 0.94, 1.2]} castShadow>
          <sphereGeometry args={[0.23, 14, 14]} />
          <meshStandardMaterial color="#D97706" roughness={0.68} />
        </mesh>
        {/* Sky-blue collar */}
        <mesh position={[0, 0.36, 0.03]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.15, 0.036, 8, 14]} />
          <meshStandardMaterial color="#38BDF8" roughness={0.45} />
        </mesh>

        <group ref={headRef} position={[0, 0.48, 0.07]}>
          {/* Round puppy head */}
          <mesh scale={[1.05, 0.95, 1.02]} castShadow>
            <sphereGeometry args={[0.2, 14, 14]} />
            <meshStandardMaterial color="#F59E0B" roughness={0.65} />
          </mesh>
          {/* White cream muzzle */}
          <mesh position={[0, -0.04, 0.15]} scale={[1.1, 0.85, 0.8]} castShadow>
            <sphereGeometry args={[0.095, 10, 10]} />
            <meshStandardMaterial color="#FFFBEB" roughness={0.65} />
          </mesh>
          {/* Tiny black nose + cute pink tongue */}
          <mesh position={[0, -0.01, 0.23]}>
            <sphereGeometry args={[0.028, 8, 8]} />
            <meshStandardMaterial color="#0F172A" roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.09, 0.2]} rotation={[0.3, 0, 0]}>
            <capsuleGeometry args={[0.022, 0.03, 6, 8]} />
            <meshStandardMaterial color="#FB7185" roughness={0.5} />
          </mesh>
          {/* Floppy-cute rounded ears */}
          {[-0.15, 0.15].map((ex, i) => (
            <mesh
              key={i}
              position={[ex, 0.11, 0]}
              rotation={[0.1, 0, ex < 0 ? 0.55 : -0.55]}
              scale={[0.7, 1.2, 0.6]}
              castShadow
            >
              <sphereGeometry args={[0.085, 10, 10]} />
              <meshStandardMaterial color="#92400E" roughness={0.7} />
            </mesh>
          ))}
          <CutePetEyes y={0.04} z={0.18} spread={0.075} />
        </group>

        {/* Fast-wagging puppy tail */}
        <group ref={tailRef} position={[0, 0.24, -0.22]}>
          <mesh position={[0, 0.11, -0.05]} rotation={[-0.5, 0, 0]} castShadow>
            <capsuleGeometry args={[0.045, 0.14, 6, 8]} />
            <meshStandardMaterial color="#F59E0B" roughness={0.65} />
          </mesh>
        </group>
      </group>

      {/* Cute little toy bone */}
      <group position={[-0.22, 0.055, 0.34]} rotation={[0, 0.4, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <capsuleGeometry args={[0.028, 0.12, 6, 8]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.5} />
        </mesh>
      </group>
    </group>
  );
}

export function DicePlaygroundPets({ diceAnimating }: { diceAnimating: boolean }) {
  return (
    <group position={[0, 0.38, 2.18]}>
      {/* Warm wooden rounded dice tray rim */}
      <RoundedBox args={[2.06, 0.12, 1.32]} radius={0.1} smoothness={3} position={[0, 0.03, 0]} receiveShadow castShadow>
        <meshStandardMaterial color="#B45309" roughness={0.7} />
      </RoundedBox>
      {/* Plush pastel dice mat */}
      <RoundedBox args={[1.82, 0.1, 1.08]} radius={0.08} smoothness={3} position={[0, 0.055, 0]} receiveShadow>
        <meshStandardMaterial color="#FEF3C7" roughness={0.85} />
      </RoundedBox>
      {/* Inner soft mint felt accent */}
      <RoundedBox args={[1.56, 0.04, 0.84]} radius={0.06} smoothness={2} position={[0, 0.09, 0]} receiveShadow>
        <meshStandardMaterial color="#A7F3D0" roughness={0.9} />
      </RoundedBox>

      {/* Cute Playing Cat & Dog beside the dice tray */}
      <ChubbyPlayingCat excited={diceAnimating} />
      <ChubbyPlayingDog excited={diceAnimating} />
    </group>
  );
}
