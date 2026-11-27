import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

// Target Euler rotations so face value `v` (1..6) faces UP (+Y)
// Faces mapping: +Y=1, -Y=6, +Z=2, -Z=5, +X=3, -X=4
function getTargetEulerForFace(value: number): [number, number, number] {
  switch (value) {
    case 1:
      return [0, 0, 0];
    case 2:
      return [-Math.PI / 2, 0, 0];
    case 3:
      return [0, 0, Math.PI / 2];
    case 4:
      return [0, 0, -Math.PI / 2];
    case 5:
      return [Math.PI / 2, 0, 0];
    case 6:
    default:
      return [Math.PI, 0, 0];
  }
}

function Pip({ pos }: { pos: [number, number, number] }) {
  return (
    <mesh position={pos}>
      <sphereGeometry args={[0.048, 10, 10]} />
      <meshStandardMaterial color="#1E293B" roughness={0.4} />
    </mesh>
  );
}

function SingleDieMesh() {
  const s = 0.25;
  const o = 0.11;
  return (
    <group>
      <RoundedBox args={[0.48, 0.48, 0.48]} radius={0.11} smoothness={3} castShadow receiveShadow>
        <meshStandardMaterial color="#FFFFFF" roughness={0.42} />
      </RoundedBox>
      {/* +Y: 1 */}
      <Pip pos={[0, s, 0]} />
      {/* -Y: 6 */}
      <Pip pos={[-o, -s, -o]} />
      <Pip pos={[o, -s, -o]} />
      <Pip pos={[-o, -s, 0]} />
      <Pip pos={[o, -s, 0]} />
      <Pip pos={[-o, -s, o]} />
      <Pip pos={[o, -s, o]} />
      {/* +Z: 2 */}
      <Pip pos={[-o, o, s]} />
      <Pip pos={[o, -o, s]} />
      {/* -Z: 5 */}
      <Pip pos={[-o, o, -s]} />
      <Pip pos={[o, o, -s]} />
      <Pip pos={[0, 0, -s]} />
      <Pip pos={[-o, -o, -s]} />
      <Pip pos={[o, -o, -s]} />
      {/* +X: 3 */}
      <Pip pos={[s, o, -o]} />
      <Pip pos={[s, 0, 0]} />
      <Pip pos={[s, -o, o]} />
      {/* -X: 4 */}
      <Pip pos={[-s, o, -o]} />
      <Pip pos={[-s, o, o]} />
      <Pip pos={[-s, -o, -o]} />
      <Pip pos={[-s, -o, o]} />
    </group>
  );
}

interface Dice3DProps {
  lastDice: [number, number] | null;
  turnCount: number;
}

export function Dice3D({ lastDice, turnCount }: Dice3DProps) {
  const d1Ref = useRef<THREE.Group>(null);
  const d2Ref = useRef<THREE.Group>(null);
  const rollProgress = useRef(1);
  const prevKey = useRef('');

  useEffect(() => {
    const key = `${turnCount}_${lastDice?.[0] ?? 0}_${lastDice?.[1] ?? 0}`;
    if (lastDice && key !== prevKey.current) {
      prevKey.current = key;
      rollProgress.current = 0;
    }
  }, [lastDice, turnCount]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const val1 = lastDice?.[0] ?? 1;
    const val2 = lastDice?.[1] ?? 6;
    const target1 = getTargetEulerForFace(val1);
    const target2 = getTargetEulerForFace(val2);

    if (rollProgress.current < 1) {
      rollProgress.current = Math.min(1, rollProgress.current + dt * 2.1);
      const t = rollProgress.current;
      const bounce = Math.abs(Math.sin(t * Math.PI * 2.5)) * (1 - t) * 1.15;
      const spin = (1 - t) * Math.PI * 6;

      if (d1Ref.current) {
        d1Ref.current.position.y = 0.72 + bounce;
        d1Ref.current.rotation.set(target1[0] + spin, target1[1] + spin * 0.7, target1[2]);
      }
      if (d2Ref.current) {
        d2Ref.current.position.y = 0.72 + bounce * 0.9;
        d2Ref.current.rotation.set(target2[0] - spin, target2[1] + spin, target2[2] + spin * 0.5);
      }
    } else {
      if (d1Ref.current) {
        d1Ref.current.position.y = 0.72;
        d1Ref.current.rotation.set(...target1);
      }
      if (d2Ref.current) {
        d2Ref.current.position.y = 0.72;
        d2Ref.current.rotation.set(...target2);
      }
    }
  });

  return (
    <group position={[0, 0, 2.2]}>
      <group ref={d1Ref} position={[-0.42, 0.72, 0]}>
        <SingleDieMesh />
      </group>
      <group ref={d2Ref} position={[0.42, 0.72, 0.1]}>
        <SingleDieMesh />
      </group>
    </group>
  );
}
