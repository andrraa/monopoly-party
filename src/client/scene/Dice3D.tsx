import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { audioManager } from '../store/audioManager';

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

const dieFaceTextureCache = new Map<number, THREE.CanvasTexture>();

const PIP_LAYOUTS: Record<number, Array<[number, number]>> = {
  1: [[0.5, 0.5]],
  2: [
    [0.27, 0.27],
    [0.73, 0.73],
  ],
  3: [
    [0.25, 0.25],
    [0.5, 0.5],
    [0.75, 0.75],
  ],
  4: [
    [0.28, 0.28],
    [0.72, 0.28],
    [0.28, 0.72],
    [0.72, 0.72],
  ],
  5: [
    [0.26, 0.26],
    [0.74, 0.26],
    [0.5, 0.5],
    [0.26, 0.74],
    [0.74, 0.74],
  ],
  6: [
    [0.28, 0.23],
    [0.72, 0.23],
    [0.28, 0.5],
    [0.72, 0.5],
    [0.28, 0.77],
    [0.72, 0.77],
  ],
};

function getDieFaceTexture(face: 1 | 2 | 3 | 4 | 5 | 6): THREE.CanvasTexture {
  const cached = dieFaceTextureCache.get(face);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm ivory background matching Pasar Malam dice
  ctx.fillStyle = '#FFFDF6';
  ctx.fillRect(0, 0, size, size);

  const pips = PIP_LAYOUTS[face];
  const radius = face === 1 ? 34 : 23;
  const color = face === 1 ? '#C94C3A' : '#2A1C10';

  for (const [nx, ny] of pips) {
    const cx = nx * size;
    const cy = ny * size;

    // Subtle recessed highlight at bottom-right
    ctx.beginPath();
    ctx.arc(cx + 2, cy + 3, radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.fill();

    // Crisp recessed pip
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();

    // Subtle inner shadow top-left
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.88, Math.PI, Math.PI * 1.85);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  dieFaceTextureCache.set(face, texture);
  return texture;
}

function SingleDieMesh() {
  const faces = useMemo(
    () => ({
      1: getDieFaceTexture(1),
      2: getDieFaceTexture(2),
      3: getDieFaceTexture(3),
      4: getDieFaceTexture(4),
      5: getDieFaceTexture(5),
      6: getDieFaceTexture(6),
    }),
    []
  );

  // Box is 0.50 x 0.50 x 0.50 with radius 0.10 -> flat inner face area ~0.31 x 0.31
  const d = 0.2508;
  const faceSize = 0.31;

  return (
    <group>
      <RoundedBox args={[0.5, 0.5, 0.5]} radius={0.1} smoothness={4} castShadow receiveShadow>
        <meshStandardMaterial color="#FFFDF7" roughness={0.34} metalness={0.04} />
      </RoundedBox>

      {/* +Y: 1 */}
      <mesh position={[0, d, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[faceSize, faceSize]} />
        <meshStandardMaterial map={faces[1]} roughness={0.36} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      {/* -Y: 6 */}
      <mesh position={[0, -d, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[faceSize, faceSize]} />
        <meshStandardMaterial map={faces[6]} roughness={0.36} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      {/* +Z: 2 */}
      <mesh position={[0, 0, d]}>
        <planeGeometry args={[faceSize, faceSize]} />
        <meshStandardMaterial map={faces[2]} roughness={0.36} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      {/* -Z: 5 */}
      <mesh position={[0, 0, -d]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[faceSize, faceSize]} />
        <meshStandardMaterial map={faces[5]} roughness={0.36} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      {/* +X: 3 */}
      <mesh position={[d, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[faceSize, faceSize]} />
        <meshStandardMaterial map={faces[3]} roughness={0.36} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      {/* -X: 4 */}
      <mesh position={[-d, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[faceSize, faceSize]} />
        <meshStandardMaterial map={faces[4]} roughness={0.36} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
    </group>
  );
}

function createTotalBadgeTexture(d1: number, d2: number): THREE.CanvasTexture {
  const w = 384;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const isDoubles = d1 === d2;
  const total = d1 + d2;

  ctx.fillStyle = isDoubles ? '#FFEDB8' : '#FFFAF0';
  ctx.fillRect(0, 0, w, h);

  // Inner border
  ctx.strokeStyle = isDoubles ? '#F2B705' : '#D9C49A';
  ctx.lineWidth = 12;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  // Top label
  ctx.fillStyle = isDoubles ? '#A83A2B' : '#6B5138';
  ctx.font = '800 28px "Baloo 2", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isDoubles ? 'ANGKA KEMBAR!' : 'TOTAL DADU', w / 2, 42);

  // Big bold total number
  ctx.fillStyle = '#2A1C10';
  ctx.font = '800 76px "Baloo 2", sans-serif';
  ctx.fillText(`${total}`, w / 2 - 48, 118);

  // Breakdown pill
  ctx.fillStyle = '#10294E';
  ctx.beginPath();
  ctx.roundRect(w / 2 + 6, 86, 128, 56, 20);
  ctx.fill();

  ctx.fillStyle = '#FFF3D6';
  ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${d1} + ${d2}`, w / 2 + 70, 116);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function DiceTotalPopup3D({
  d1,
  d2,
  visible,
}: {
  d1: number;
  d2: number;
  visible: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const ageRef = useRef(0);
  const texture = useMemo(() => createTotalBadgeTexture(d1, d2), [d1, d2]);

  useEffect(() => {
    ageRef.current = 0;
    return () => {
      texture.dispose();
    };
  }, [texture, visible]);

  useFrame((_, delta) => {
    if (!groupRef.current || !visible) return;
    const dt = Math.min(delta, 0.05);
    ageRef.current += dt;
    const age = ageRef.current;

    // Elastic pop-in (0..0.28s), hold (0.28..1.85s), shrink-out (1.85..2.25s)
    let s = 1;
    if (age < 0.16) {
      s = (age / 0.16) * 1.15;
    } else if (age < 0.28) {
      s = THREE.MathUtils.lerp(1.15, 1.0, (age - 0.16) / 0.12);
    } else if (age > 1.85) {
      s = Math.max(0.001, 1 - (age - 1.85) / 0.35);
    }

    const floatY = 1.52 + Math.min(0.28, age * 0.16);
    groupRef.current.position.y = floatY;
    groupRef.current.scale.setScalar(s);
  });

  if (!visible) return null;

  return (
    <Billboard follow lockX={false} lockY={false} lockZ={false}>
      <group ref={groupRef} position={[0, 1.52, 0]} scale={0.01}>
        <RoundedBox args={[1.52, 0.78, 0.14]} radius={0.14} smoothness={3} castShadow>
          <meshStandardMaterial color="#F59E0B" roughness={0.4} />
        </RoundedBox>
        <mesh position={[0, 0, 0.072]}>
          <planeGeometry args={[1.4, 0.68]} />
          <meshBasicMaterial map={texture} />
        </mesh>
      </group>
    </Billboard>
  );
}

interface Dice3DProps {
  lastDice: [number, number] | null;
  rollSeq: number;
  rollPower?: number;
  onRollComplete?: () => void;
}

const TRAY_REST_Y = 0.7;

export function Dice3D({ lastDice, rollSeq, rollPower = 0.65, onRollComplete }: Dice3DProps) {
  const d1Ref = useRef<THREE.Group>(null);
  const d2Ref = useRef<THREE.Group>(null);
  const rollProgress = useRef(1);
  const prevSeq = useRef(0);
  const bounceSoundPlayed = useRef(false);
  const popupTriggeredRef = useRef(true);
  const completedRef = useRef(true);
  const [showPopup, setShowPopup] = useState(false);

  const onRollCompleteRef = useRef(onRollComplete);
  onRollCompleteRef.current = onRollComplete;

  useEffect(() => {
    d1Ref.current?.position.set(-0.38, TRAY_REST_Y, 0.04);
    d2Ref.current?.position.set(0.38, TRAY_REST_Y, -0.04);
  }, []);

  useEffect(() => {
    if (rollSeq === 0 || rollSeq === prevSeq.current || !lastDice) return;
    prevSeq.current = rollSeq;
    rollProgress.current = 0;
    bounceSoundPlayed.current = false;
    popupTriggeredRef.current = false;
    completedRef.current = false;
    setShowPopup(false);
  }, [rollSeq, lastDice]);

  useEffect(() => {
    if (!showPopup) return;
    const notifyTimer = window.setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        onRollCompleteRef.current?.();
      }
    }, 520);

    const hideTimer = window.setTimeout(() => {
      setShowPopup(false);
    }, 2250);

    return () => {
      clearTimeout(notifyTimer);
      clearTimeout(hideTimer);
    };
  }, [showPopup, rollSeq]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const val1 = lastDice?.[0] ?? 1;
    const val2 = lastDice?.[1] ?? 6;
    const target1 = getTargetEulerForFace(val1);
    const target2 = getTargetEulerForFace(val2);

    if (rollProgress.current < 1) {
      const p = Math.max(0.15, Math.min(1, rollPower));
      const rollRate = 0.78 + (1 - p) * 0.28;
      rollProgress.current = Math.min(1, rollProgress.current + dt * rollRate);
      const t = rollProgress.current;
      const easeOut = 1 - Math.pow(1 - t, 3);
      const bounce =
        Math.abs(Math.sin(t * Math.PI * 2.25)) * Math.pow(1 - t, 1.55) * (0.85 + p * 0.95);
      const spin = Math.pow(1 - t, 2.15) * Math.PI * (3.2 + p * 3.8);
      const spreadX = 0.65 + p * 0.52;
      const spreadZ = 0.18 + p * 0.2;

      if (t > 0.42 && !bounceSoundPlayed.current) {
        bounceSoundPlayed.current = true;
        audioManager.play('hop');
      }

      if (d1Ref.current) {
        d1Ref.current.position.set(
          THREE.MathUtils.lerp(-spreadX, -0.38, easeOut),
          TRAY_REST_Y + bounce,
          THREE.MathUtils.lerp(-spreadZ, 0.04, easeOut)
        );
        d1Ref.current.rotation.set(target1[0] + spin, target1[1] + spin * 0.7, target1[2] + spin * 0.25);
      }
      if (d2Ref.current) {
        d2Ref.current.position.set(
          THREE.MathUtils.lerp(spreadX, 0.38, easeOut),
          TRAY_REST_Y + bounce * 0.92,
          THREE.MathUtils.lerp(spreadZ, -0.04, easeOut)
        );
        d2Ref.current.rotation.set(target2[0] - spin, target2[1] + spin * 0.9, target2[2] - spin * 0.3);
      }

      if (rollProgress.current >= 1 && !popupTriggeredRef.current) {
        popupTriggeredRef.current = true;
        setShowPopup(true);
      }
    } else {
      if (d1Ref.current) {
        d1Ref.current.position.set(-0.38, TRAY_REST_Y, 0.04);
        d1Ref.current.rotation.set(...target1);
      }
      if (d2Ref.current) {
        d2Ref.current.position.set(0.38, TRAY_REST_Y, -0.04);
        d2Ref.current.rotation.set(...target2);
      }
    }
  });

  return (
    <group position={[0, 0, 2.18]}>
      <group ref={d1Ref}>
        <SingleDieMesh />
      </group>
      <group ref={d2Ref}>
        <SingleDieMesh />
      </group>
      {lastDice && (
        <DiceTotalPopup3D d1={lastDice[0]} d2={lastDice[1]} visible={showPopup} />
      )}
    </group>
  );
}
