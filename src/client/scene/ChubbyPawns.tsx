import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { GameState, MoveAnimationStep, MoveTrace, PlayerState } from '@shared/types/game';
import { audioManager } from '../store/audioManager';
import { getPawnWorldPosition } from './boardCoords';
import { buildCharacterModel, idleAnimateCharacter } from './characterModels';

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

  const characterModel = useMemo(() => {
    const m = buildCharacterModel(player.pawn);
    m.userData.baseY = 0;
    return m;
  }, [player.pawn]);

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
      animRef.current.isMoving = false;
      animRef.current.stepQueue = [];
      onAnimationChange?.(false);
    }
  }, [player.bankrupt, onAnimationChange]);

  useEffect(() => {
    const anim = animRef.current;
    if (!anim.initialized) {
      anim.initialized = true;
      anim.displayPos = player.position;
      anim.lastTraceId = moveTrace?.id ?? 0;
      return;
    }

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
      targetVecRef.current.set(rest[0], rest[1], rest[2]);
      groupRef.current.position.lerp(targetVecRef.current, 0.16);
    }

    bodyRef.current.rotation.y = anim.facingY;
    bodyRef.current.rotation.x =
      shouldWalk && anim.stepProgress > 0 ? Math.sin(anim.stepProgress * Math.PI) * 0.14 : 0;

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

    idleAnimateCharacter(characterModel, player.pawn, clock.elapsedTime, slotIndex * 1.7, false);

    if (ringRef.current && isCurrentTurn) {
      const pulse = 1 + Math.sin(clock.elapsedTime * 3.8) * 0.07;
      ringRef.current.scale.set(pulse, pulse, 1);
    }

    if (isCurrentTurn && activePawnPosRef && groupRef.current) {
      activePawnPosRef.current.copy(groupRef.current.position);
    }
  });

  if (player.bankrupt) return null;

  return (
    <group ref={groupRef}>
      {/* Player-colored base disc */}
      <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.31, 0.35, 0.09, 18]} />
        <meshLambertMaterial color={player.color} flatShading />
      </mesh>

      {/* Active turn glowing kunyit gold ring */}
      <mesh ref={ringRef} position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.35, 0.028, 6, 18]} />
        <meshLambertMaterial
          color="#f2b705"
          emissive="#f2b705"
          emissiveIntensity={isCurrentTurn ? 1.3 : 0}
        />
      </mesh>

      {/* Distinct low-poly 3D character */}
      <group ref={bodyRef} position={[0, 0.09, 0]}>
        <group scale={0.68}>
          <primitive object={characterModel} />
        </group>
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
  const activeCountRef = useRef(0);

  const handlePawnAnim = useRef((animating: boolean) => {
    activeCountRef.current = Math.max(0, activeCountRef.current + (animating ? 1 : -1));
    onPawnAnimatingChange?.(activeCountRef.current > 0);
  });

  useEffect(() => {
    handlePawnAnim.current = (animating: boolean) => {
      activeCountRef.current = Math.max(0, activeCountRef.current + (animating ? 1 : -1));
      onPawnAnimatingChange?.(activeCountRef.current > 0);
    };
  }, [onPawnAnimatingChange]);

  const stableOnAnim = useCallback((val: boolean) => {
    handlePawnAnim.current(val);
  }, []);

  return (
    <group>
      {gameState.players.map((player, idx) => (
        <AnimatedPawn
          key={player.id}
          player={player}
          slotIndex={idx}
          isCurrentTurn={idx === gameState.currentPlayerIndex}
          diceAnimating={diceAnimating}
          moveTrace={gameState.lastMoveTrace}
          activePawnPosRef={activePawnPosRef}
          onAnimationChange={stableOnAnim}
          onPassedGo={onPawnPassedGo}
        />
      ))}
    </group>
  );
}
