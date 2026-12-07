import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { GameState, MoveAnimationStep, MoveTrace, PawnId, PlayerState } from '@shared/types/game';
import { ChubbyModel } from '../assets/ChubbyModel';
import { getPawnMeta } from '../assets/manifest';
import { audioManager } from '../store/audioManager';
import { getPawnWorldPosition } from './boardCoords';

function CuteEyes({ y = 0.62, z = 0.24, spread = 0.09 }: { y?: number; z?: number; spread?: number }) {
  return (
    <group>
      {[-spread, spread].map((ex, i) => (
        <group key={i} position={[ex, y, z]}>
          <mesh>
            <sphereGeometry args={[0.042, 10, 10]} />
            <meshStandardMaterial color="#0F172A" roughness={0.2} />
          </mesh>
          <mesh position={[0.012, 0.014, 0.03]}>
            <sphereGeometry args={[0.014, 6, 6]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function ProceduralPawnMesh({ pawn }: { pawn: PawnId }) {
  switch (pawn) {
    case 'komodo':
      return (
        <group>
          {/* Chubby green body */}
          <mesh position={[0, 0.34, 0]} scale={[1.1, 0.95, 1.2]} castShadow>
            <sphereGeometry args={[0.28, 16, 16]} />
            <meshStandardMaterial color="#4ADE80" roughness={0.65} />
          </mesh>
          {/* Red scarf */}
          <mesh position={[0, 0.52, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.19, 0.055, 10, 18]} />
            <meshStandardMaterial color="#EF4444" roughness={0.55} />
          </mesh>
          {/* Big round head */}
          <mesh position={[0, 0.68, 0.06]} scale={[1.05, 0.92, 1.25]} castShadow>
            <sphereGeometry args={[0.22, 16, 16]} />
            <meshStandardMaterial color="#22C55E" roughness={0.65} />
          </mesh>
          {/* Cute tail */}
          <mesh position={[0, 0.2, -0.3]} rotation={[0.5, 0, 0]} castShadow>
            <coneGeometry args={[0.12, 0.35, 12]} />
            <meshStandardMaterial color="#22C55E" roughness={0.65} />
          </mesh>
          <CuteEyes y={0.72} z={0.28} spread={0.09} />
        </group>
      );

    case 'ondel':
      return (
        <group>
          {/* Chubby Batik gown */}
          <mesh position={[0, 0.32, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.3, 0.44, 16]} />
            <meshStandardMaterial color="#EC4899" roughness={0.65} />
          </mesh>
          {/* Big round face */}
          <mesh position={[0, 0.66, 0]} castShadow>
            <sphereGeometry args={[0.24, 16, 16]} />
            <meshStandardMaterial color="#FDE68A" roughness={0.6} />
          </mesh>
          {/* Kembang kelapa crown */}
          {[-0.22, -0.11, 0, 0.11, 0.22].map((kx, idx) => (
            <mesh key={idx} position={[kx, 0.95 - Math.abs(kx) * 0.3, 0]} castShadow>
              <sphereGeometry args={[0.055, 8, 8]} />
              <meshStandardMaterial
                color={['#EF4444', '#FACC15', '#38BDF8', '#22C55E', '#A855F7'][idx]}
                roughness={0.45}
              />
            </mesh>
          ))}
          <CuteEyes y={0.68} z={0.22} spread={0.085} />
        </group>
      );

    case 'bakso':
      return (
        <group>
          {/* Cart body */}
          <RoundedBox args={[0.5, 0.36, 0.42]} radius={0.08} smoothness={2} position={[0, 0.36, 0]} castShadow>
            <meshStandardMaterial color="#38BDF8" roughness={0.6} />
          </RoundedBox>
          {/* Wood top */}
          <RoundedBox args={[0.54, 0.08, 0.46]} radius={0.03} smoothness={2} position={[0, 0.56, 0]} castShadow>
            <meshStandardMaterial color="#D97706" roughness={0.7} />
          </RoundedBox>
          {/* Soup pot + meatballs */}
          <mesh position={[0, 0.68, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.12, 0.16, 14]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.35} metalness={0.4} />
          </mesh>
          {/* Wheels */}
          {[-0.22, 0.22].map((wx, i) => (
            <mesh key={i} position={[wx, 0.16, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
              <torusGeometry args={[0.1, 0.04, 8, 14]} />
              <meshStandardMaterial color="#334155" roughness={0.75} />
            </mesh>
          ))}
          <CuteEyes y={0.4} z={0.21} spread={0.09} />
        </group>
      );

    case 'becak':
      return (
        <group>
          <RoundedBox args={[0.44, 0.26, 0.44]} radius={0.09} smoothness={2} position={[0, 0.28, 0.04]} castShadow>
            <meshStandardMaterial color="#F59E0B" roughness={0.6} />
          </RoundedBox>
          {/* Canopy */}
          <mesh position={[0, 0.62, -0.02]} scale={[1.15, 0.7, 1.1]} castShadow>
            <sphereGeometry args={[0.25, 14, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#FDE047" roughness={0.55} />
          </mesh>
          {[-0.23, 0.23].map((wx, i) => (
            <mesh key={i} position={[wx, 0.16, 0.05]} rotation={[0, Math.PI / 2, 0]} castShadow>
              <torusGeometry args={[0.11, 0.04, 8, 14]} />
              <meshStandardMaterial color="#1E293B" roughness={0.75} />
            </mesh>
          ))}
          <CuteEyes y={0.32} z={0.26} spread={0.08} />
        </group>
      );

    case 'garuda':
      return (
        <group>
          <mesh position={[0, 0.34, 0]} castShadow>
            <sphereGeometry args={[0.27, 16, 16]} />
            <meshStandardMaterial color="#F59E0B" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.66, 0.03]} castShadow>
            <sphereGeometry args={[0.23, 16, 16]} />
            <meshStandardMaterial color="#FACC15" roughness={0.5} />
          </mesh>
          {/* Cute wings */}
          {[-0.28, 0.28].map((wx, i) => (
            <mesh key={i} position={[wx, 0.38, -0.02]} rotation={[0, 0, wx < 0 ? 0.5 : -0.5]} scale={[0.5, 1.1, 0.8]} castShadow>
              <sphereGeometry args={[0.16, 10, 10]} />
              <meshStandardMaterial color="#D97706" roughness={0.6} />
            </mesh>
          ))}
          {/* Rounded golden beak */}
          <mesh position={[0, 0.64, 0.25]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <coneGeometry args={[0.075, 0.14, 12]} />
            <meshStandardMaterial color="#FB923C" roughness={0.45} />
          </mesh>
          <CuteEyes y={0.72} z={0.23} spread={0.085} />
        </group>
      );

    case 'orangutan':
      return (
        <group>
          <mesh position={[0, 0.34, 0]} scale={[1.15, 0.98, 1.05]} castShadow>
            <sphereGeometry args={[0.28, 16, 16]} />
            <meshStandardMaterial color="#EA580C" roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.68, 0.02]} castShadow>
            <sphereGeometry args={[0.23, 16, 16]} />
            <meshStandardMaterial color="#F97316" roughness={0.7} />
          </mesh>
          {/* Chubby face mask */}
          <mesh position={[0, 0.65, 0.15]} scale={[1.1, 0.9, 0.6]} castShadow>
            <sphereGeometry args={[0.16, 12, 12]} />
            <meshStandardMaterial color="#FED7AA" roughness={0.65} />
          </mesh>
          {/* Yellow banana */}
          <mesh position={[0.24, 0.42, 0.16]} rotation={[0.4, 0, -0.5]} castShadow>
            <capsuleGeometry args={[0.045, 0.16, 6, 10]} />
            <meshStandardMaterial color="#FACC15" roughness={0.45} />
          </mesh>
          <CuteEyes y={0.7} z={0.24} spread={0.075} />
        </group>
      );
  }
}

interface SinglePawnProps {
  player: PlayerState;
  slotIndex: number;
  isCurrentTurn: boolean;
  diceAnimating: boolean;
  moveTrace?: MoveTrace | null;
  activePawnPosRef?: React.MutableRefObject<THREE.Vector3>;
  onAnimationChange?: (animating: boolean) => void;
  onPassedGo?: (playerId: string) => void;
}

function normalizeAngleDiff(diff: number): number {
  let d = diff;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function AnimatedPawn({
  player,
  slotIndex,
  isCurrentTurn,
  diceAnimating,
  moveTrace,
  activePawnPosRef,
  onAnimationChange,
  onPassedGo,
}: SinglePawnProps) {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const animRef = useRef({
    displayPos: player.position,
    stepQueue: [] as MoveAnimationStep[],
    stepProgress: 0,
    stepPause: 0,
    squash: 0,
    facingY: 0,
    isMoving: false,
    initialized: false,
    lastTraceId: moveTrace?.id ?? 0,
  });
  const initialPos = useRef(getPawnWorldPosition(player.position, slotIndex, player.inJail));
  const targetVecRef = useRef(new THREE.Vector3());

  useEffect(() => {
    if (groupRef.current) {
      groupRef.current.position.set(
        initialPos.current[0],
        initialPos.current[1],
        initialPos.current[2]
      );
    }
  }, []);

  useEffect(() => {
    return () => {
      if (animRef.current.isMoving) {
        animRef.current.isMoving = false;
        onAnimationChange?.(false);
      }
    };
  }, [onAnimationChange]);

  useEffect(() => {
    if (player.bankrupt && animRef.current.isMoving) {
      animRef.current.stepQueue = [];
      animRef.current.isMoving = false;
      onAnimationChange?.(false);
    }
  }, [player.bankrupt, onAnimationChange]);

  useEffect(() => {
    const anim = animRef.current;
    if (!anim.initialized) {
      anim.displayPos = player.position;
      anim.lastTraceId = moveTrace?.id ?? 0;
      anim.initialized = true;
      return;
    }

    // Prefer explicit sequential trace (so Go-To-Jail / Chance cards walk to trigger tile FIRST, then warp!)
    if (
      moveTrace &&
      moveTrace.playerId === player.id &&
      moveTrace.id !== anim.lastTraceId &&
      moveTrace.steps.length > 0
    ) {
      anim.lastTraceId = moveTrace.id;
      for (const step of moveTrace.steps) {
        anim.stepQueue.push({ ...step });
      }
      return;
    }

    const lastTarget =
      anim.stepQueue.length > 0 ? anim.stepQueue[anim.stepQueue.length - 1].tile : anim.displayPos;

    if (lastTarget === player.position) return;

    const dist = (player.position - lastTarget + 40) % 40;
    if (player.inJail || dist > 14) {
      anim.stepQueue.push({ tile: player.position, kind: 'warp', pauseBefore: 0.3 });
    } else {
      for (let i = 1; i <= dist; i++) {
        anim.stepQueue.push({ tile: (lastTarget + i) % 40, kind: 'hop' });
      }
    }
  }, [player.position, player.inJail, player.id, moveTrace]);

  useFrame(({ clock }, delta) => {
    if (!groupRef.current || !bodyRef.current) return;
    const dt = Math.min(delta, 0.05);
    const anim = animRef.current;

    const shouldWalk = !diceAnimating && anim.stepQueue.length > 0;
    if (shouldWalk && !anim.isMoving) {
      anim.isMoving = true;
      onAnimationChange?.(true);
    }

    if (shouldWalk) {
      const currentStep = anim.stepQueue[0];
      if (currentStep.pauseBefore && currentStep.pauseBefore > 0 && anim.stepProgress === 0) {
        anim.stepPause = currentStep.pauseBefore;
        currentStep.pauseBefore = 0;
      }

      if (anim.stepPause > 0) {
        anim.stepPause = Math.max(0, anim.stepPause - dt);
      } else {
        const nextTile = currentStep.tile;
        const isWarp = currentStep.kind === 'warp';
        const isFinalStep = anim.stepQueue.length === 1;
        const fromPos = getPawnWorldPosition(anim.displayPos, slotIndex, false);
        const toPos = getPawnWorldPosition(
          nextTile,
          slotIndex,
          isFinalStep && nextTile === player.position && player.inJail
        );

        // Smooth facing angle toward walk direction
        const dx = toPos[0] - fromPos[0];
        const dz = toPos[2] - fromPos[2];
        if (dx * dx + dz * dz > 0.0001) {
          const targetYaw = Math.atan2(dx, dz);
          anim.facingY += normalizeAngleDiff(targetYaw - anim.facingY) * Math.min(1, dt * 12);
        }

        const speed = isWarp ? 1.45 : 2.55;
        anim.stepProgress += dt * speed;
        if (anim.stepProgress >= 1) {
          anim.displayPos = nextTile;
          anim.stepQueue.shift();
          anim.stepProgress = 0;
          anim.stepPause = anim.stepQueue.length > 0 ? 0.06 : 0;
          anim.squash = isWarp ? 1.2 : 1;
          audioManager.play('hop');
          if (currentStep.passedGo) {
            onPassedGo?.(player.id);
          }
          groupRef.current.position.set(toPos[0], toPos[1], toPos[2]);
          if (anim.stepQueue.length === 0) {
            anim.isMoving = false;
            onAnimationChange?.(false);
          }
        } else {
          const t = anim.stepProgress;
          const ease = t * t * (3 - 2 * t);
          const x = THREE.MathUtils.lerp(fromPos[0], toPos[0], ease);
          const z = THREE.MathUtils.lerp(fromPos[2], toPos[2], ease);
          const arcHeight = isWarp ? 1.65 : 0.46;
          const arc = Math.pow(Math.sin(t * Math.PI), 0.85) * arcHeight;
          groupRef.current.position.set(x, fromPos[1] + arc, z);
        }
      }
    } else {
      const rest = getPawnWorldPosition(
        anim.displayPos,
        slotIndex,
        anim.displayPos === player.position && player.inJail
      );
      const idleBob = isCurrentTurn && !diceAnimating ? Math.sin(clock.elapsedTime * 3.0) * 0.035 : 0;
      targetVecRef.current.set(rest[0], rest[1] + idleBob, rest[2]);
      groupRef.current.position.lerp(targetVecRef.current, 0.16);
    }

    // Apply smooth facing + slight forward lean while hopping
    bodyRef.current.rotation.y = anim.facingY;
    bodyRef.current.rotation.x = shouldWalk && anim.stepProgress > 0
      ? Math.sin(anim.stepProgress * Math.PI) * 0.14
      : 0;

    // Squash & stretch recovery
    if (anim.squash > 0.01) {
      anim.squash = Math.max(0, anim.squash - dt * 4.2);
      const sy = 1 - anim.squash * 0.2;
      const sxz = 1 + anim.squash * 0.14;
      bodyRef.current.scale.set(sxz, sy, sxz);
    } else if (shouldWalk && anim.stepProgress > 0 && anim.stepProgress < 0.35) {
      bodyRef.current.scale.set(0.94, 1.09, 0.94);
    } else {
      bodyRef.current.scale.set(1, 1, 1);
    }

    if (ringRef.current && isCurrentTurn) {
      const pulse = 1 + Math.sin(clock.elapsedTime * 4) * 0.08;
      ringRef.current.scale.set(pulse, pulse, 1);
    }

    if (isCurrentTurn && activePawnPosRef && groupRef.current) {
      activePawnPosRef.current.copy(groupRef.current.position);
    }
  });

  if (player.bankrupt) return null;

  const meta = getPawnMeta(player.pawn);

  return (
    <group ref={groupRef}>
      {/* Player Base Disc */}
      <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.28, 0.31, 0.07, 18]} />
        <meshStandardMaterial color={player.color} roughness={0.45} />
      </mesh>

      {/* Active turn glowing floor ring */}
      {isCurrentTurn && (
        <mesh ref={ringRef} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.34, 0.42, 24]} />
          <meshBasicMaterial color="#FACC15" transparent opacity={0.9} />
        </mesh>
      )}

      {/* Chubby Pawn Body */}
      <group ref={bodyRef} scale={0.78}>
        <ChubbyModel
          glbUrl={meta.glbUrl}
          fallback={<ProceduralPawnMesh pawn={player.pawn} />}
        />
      </group>
    </group>
  );
}

interface ChubbyPawnsProps {
  gameState: GameState;
  diceAnimating: boolean;
  activePawnPosRef?: React.MutableRefObject<THREE.Vector3>;
  onPawnAnimatingChange?: (animating: boolean) => void;
  onPawnPassedGo?: (playerId: string) => void;
}

export function ChubbyPawns({
  gameState,
  diceAnimating,
  activePawnPosRef,
  onPawnAnimatingChange,
  onPawnPassedGo,
}: ChubbyPawnsProps) {
  const currentId = gameState.players[gameState.currentPlayerIndex]?.id;
  const movingIdsRef = useRef<Set<string>>(new Set());
  const callbacksRef = useRef<Map<string, (moving: boolean) => void>>(new Map());
  const onChangeRef = useRef(onPawnAnimatingChange);
  onChangeRef.current = onPawnAnimatingChange;

  const getPawnCallback = (playerId: string) => {
    let cb = callbacksRef.current.get(playerId);
    if (!cb) {
      cb = (moving: boolean) => {
        const set = movingIdsRef.current;
        const prevBusy = set.size > 0;
        if (moving) set.add(playerId);
        else set.delete(playerId);
        const nextBusy = set.size > 0;
        if (prevBusy !== nextBusy) {
          onChangeRef.current?.(nextBusy);
        }
      };
      callbacksRef.current.set(playerId, cb);
    }
    return cb;
  };

  useEffect(() => {
    const activeIds = new Set(gameState.players.filter((p) => !p.bankrupt).map((p) => p.id));
    let changed = false;
    for (const id of Array.from(movingIdsRef.current)) {
      if (!activeIds.has(id)) {
        movingIdsRef.current.delete(id);
        changed = true;
      }
    }
    if (changed && movingIdsRef.current.size === 0) {
      onChangeRef.current?.(false);
    }
  }, [gameState.players]);

  return (
    <group>
      {gameState.players.map((player, idx) => (
        <AnimatedPawn
          key={player.id}
          player={player}
          slotIndex={idx}
          isCurrentTurn={player.id === currentId}
          diceAnimating={diceAnimating}
          moveTrace={gameState.lastMoveTrace}
          activePawnPosRef={player.id === currentId ? activePawnPosRef : undefined}
          onAnimationChange={getPawnCallback(player.id)}
          onPassedGo={onPawnPassedGo}
        />
      ))}
    </group>
  );
}
