import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { GameState, MoveAnimationStep, MoveTrace, PlayerState } from '@shared/types/game';
import { audioManager } from '../store/audioManager';
import { getPawnSlotPlacement } from './boardCoords';
import { buildCharacterModel, idleAnimateCharacter } from './characterModels';
import { getTopDownPawnBadgeTexture } from './pawnBadgeTextures';

interface PawnOccupancyEntry {
  tile: number;
  inJail: boolean;
  bankrupt: boolean;
}

function resolveStableSlot(
  occupancy: PawnOccupancyEntry[],
  selfIndex: number,
  tile: number,
  inJail: boolean
): { localSlot: number; count: number } {
  let localSlot = 0;
  let count = 0;
  for (let i = 0; i < occupancy.length; i++) {
    const entry = occupancy[i];
    if (!entry || entry.bankrupt) continue;
    const sameGroup =
      i === selfIndex
        ? true
        : entry.tile === tile && (tile !== 10 || entry.inJail === inJail);
    if (!sameGroup) continue;
    if (i < selfIndex) localSlot++;
    count++;
  }
  return { localSlot, count: Math.max(1, count) };
}

interface SinglePawnProps {
  player: PlayerState;
  slotIndex: number;
  isCurrentTurn: boolean;
  isTopDown: boolean;
  diceAnimating: boolean;
  moveTrace?: MoveTrace | null;
  occupancyRef: React.MutableRefObject<PawnOccupancyEntry[]>;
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
  isTopDown,
  diceAnimating,
  moveTrace,
  occupancyRef,
  activePawnPosRef,
  onAnimationChange,
  onPassedGo,
}: SinglePawnProps) {
  const groupRef = useRef<THREE.Group>(null);
  const scaleWrapRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const characterModel = useMemo(() => {
    const m = buildCharacterModel(player.pawn);
    m.userData.baseY = 0;
    return m;
  }, [player.pawn]);

  const topBadgeTexture = useMemo(
    () => getTopDownPawnBadgeTexture(player.pawn, player.color),
    [player.pawn, player.color]
  );

  const animRef = useRef({
    displayPos: player.position,
    stepQueue: [] as MoveAnimationStep[],
    stepProgress: 0,
    stepPause: 0,
    squash: 0,
    facingY: 0,
    crowdScale: 1,
    isMoving: false,
    initialized: false,
    lastTraceId: moveTrace?.id ?? 0,
  });

  const targetVecRef = useRef(new THREE.Vector3());

  useEffect(() => {
    const { localSlot, count } = resolveStableSlot(
      occupancyRef.current,
      slotIndex,
      player.position,
      player.inJail
    );
    const initial = getPawnSlotPlacement(player.position, localSlot, count, player.inJail);
    animRef.current.crowdScale = initial.scale;
    if (groupRef.current) {
      groupRef.current.position.set(initial.pos[0], initial.pos[1], initial.pos[2]);
    }
    if (scaleWrapRef.current) {
      scaleWrapRef.current.scale.setScalar(initial.scale);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    const occ = occupancyRef.current[slotIndex];
    if (occ) {
      occ.bankrupt = player.bankrupt;
    }
    if (player.bankrupt && animRef.current.isMoving) {
      animRef.current.isMoving = false;
      animRef.current.stepQueue = [];
      onAnimationChange?.(false);
    }
  }, [player.bankrupt, slotIndex, occupancyRef, onAnimationChange]);

  useEffect(() => {
    const anim = animRef.current;
    if (!anim.initialized) {
      anim.initialized = true;
      anim.displayPos = player.position;
      anim.lastTraceId = moveTrace?.id ?? 0;
      occupancyRef.current[slotIndex] = {
        tile: player.position,
        inJail: player.inJail,
        bankrupt: player.bankrupt,
      };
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

    if (lastTarget === player.position) {
      const occ = occupancyRef.current[slotIndex];
      if (occ && !anim.isMoving) {
        occ.inJail = player.inJail;
      }
      return;
    }

    const dist = (player.position - lastTarget + 40) % 40;
    if (player.inJail || dist > 14) {
      anim.stepQueue.push({ tile: player.position, kind: 'warp', pauseBefore: 0.3 });
    } else {
      for (let i = 1; i <= dist; i++) {
        anim.stepQueue.push({ tile: (lastTarget + i) % 40, kind: 'hop' });
      }
    }
  }, [player.position, player.inJail, player.bankrupt, player.id, slotIndex, occupancyRef, moveTrace]);

  useFrame(({ clock }, delta) => {
    if (!groupRef.current || !bodyRef.current || !scaleWrapRef.current) return;
    const dt = Math.min(delta, 0.05);
    const anim = animRef.current;
    const smoothAlpha = 1 - Math.exp(-10 * dt);

    const shouldWalk = !diceAnimating && anim.stepQueue.length > 0;
    if (shouldWalk && !anim.isMoving) {
      anim.isMoving = true;
      onAnimationChange?.(true);
    }

    let desiredScale = anim.crowdScale;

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
        const targetInJail = isFinalStep && nextTile === player.position && player.inJail;

        // Release previous tile occupancy while mid-flight and claim destination on final hop
        occupancyRef.current[slotIndex] = {
          tile: isFinalStep ? nextTile : -1,
          inJail: targetInJail,
          bankrupt: player.bankrupt,
        };

        const fromPlacement = getPawnSlotPlacement(anim.displayPos, 0, 1, false);
        const destSlot = isFinalStep
          ? resolveStableSlot(occupancyRef.current, slotIndex, nextTile, targetInJail)
          : { localSlot: 0, count: 1 };
        const toPlacement = getPawnSlotPlacement(
          nextTile,
          destSlot.localSlot,
          destSlot.count,
          targetInJail
        );
        desiredScale = isFinalStep ? toPlacement.scale : 0.92;

        const fromPos = fromPlacement.pos;
        const toPos = toPlacement.pos;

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
            occupancyRef.current[slotIndex] = {
              tile: anim.displayPos,
              inJail: anim.displayPos === player.position && player.inJail,
              bankrupt: player.bankrupt,
            };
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
      const standingInJail = anim.displayPos === player.position && player.inJail;
      const occ = occupancyRef.current[slotIndex];
      if (!occ || occ.tile !== anim.displayPos || occ.inJail !== standingInJail) {
        occupancyRef.current[slotIndex] = {
          tile: anim.displayPos,
          inJail: standingInJail,
          bankrupt: player.bankrupt,
        };
      }
      const { localSlot, count } = resolveStableSlot(
        occupancyRef.current,
        slotIndex,
        anim.displayPos,
        standingInJail
      );
      const rest = getPawnSlotPlacement(anim.displayPos, localSlot, count, standingInJail);
      desiredScale = rest.scale;
      targetVecRef.current.set(rest.pos[0], rest.pos[1], rest.pos[2]);
      groupRef.current.position.lerp(targetVecRef.current, smoothAlpha);
    }

    anim.crowdScale = THREE.MathUtils.lerp(anim.crowdScale, desiredScale, smoothAlpha);
    scaleWrapRef.current.scale.setScalar(anim.crowdScale);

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
      const pulse = 1 + Math.sin(clock.elapsedTime * 3.8) * 0.06;
      ringRef.current.scale.set(pulse, pulse, 1);
    }

    if (isCurrentTurn && activePawnPosRef && groupRef.current) {
      activePawnPosRef.current.copy(groupRef.current.position);
    }
  });

  if (player.bankrupt) return null;

  return (
    <group ref={groupRef}>
      <group ref={scaleWrapRef}>
        {/* Dark outer bevel rim so player color disc separates cleanly from cream tiles */}
        <mesh position={[0, 0.015, 0]} receiveShadow>
          <cylinderGeometry args={[0.375, 0.39, 0.03, 24]} />
          <meshLambertMaterial color="#1b140d" flatShading />
        </mesh>

        {/* Wide player-colored base disc — wider than character body so color ring stays 100% visible */}
        <mesh position={[0, 0.055, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.35, 0.365, 0.08, 24]} />
          <meshLambertMaterial
            color={player.color}
            emissive={player.color}
            emissiveIntensity={0.22}
            flatShading
          />
        </mesh>

        {/* Active turn glowing kunyit gold ring sitting cleanly above the base disc */}
        <mesh
          ref={ringRef}
          position={[0, 0.11, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          visible={isCurrentTurn}
        >
          <torusGeometry args={[0.395, 0.036, 6, 24]} />
          <meshLambertMaterial
            color="#f2b705"
            emissive="#f2b705"
            emissiveIntensity={1.55}
          />
        </mesh>

        {/* Distinct low-poly 3D character kept compact inside the base disc footprint */}
        <group ref={bodyRef} position={[0, 0.095, 0]}>
          <group scale={0.58}>
            <primitive object={characterModel} />
          </group>
        </group>

        {/* Dari Atas-only crisp character face + player-color ring medallion (hidden in Diorama) */}
        {isTopDown && (
          <group position={[0, 1.06, 0]}>
            {isCurrentTurn && (
              <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={19}>
                <ringGeometry args={[0.37, 0.44, 28]} />
                <meshBasicMaterial color="#f2b705" depthTest={false} />
              </mesh>
            )}
            <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={20}>
              <circleGeometry args={[0.37, 28]} />
              <meshBasicMaterial map={topBadgeTexture} transparent depthTest={false} />
            </mesh>
          </group>
        )}
      </group>
    </group>
  );
}

interface ChubbyPawnsProps {
  gameState: GameState;
  diceAnimating: boolean;
  isTopDown?: boolean;
  activePawnPosRef?: React.MutableRefObject<THREE.Vector3>;
  onPawnAnimatingChange?: (animating: boolean) => void;
  onPawnPassedGo?: (playerId: string) => void;
}

export function ChubbyPawns({
  gameState,
  diceAnimating,
  isTopDown = false,
  activePawnPosRef,
  onPawnAnimatingChange,
  onPawnPassedGo,
}: ChubbyPawnsProps) {
  const activeCountRef = useRef(0);
  const occupancyRef = useRef<PawnOccupancyEntry[]>(
    gameState.players.map((p) => ({
      tile: p.position,
      inJail: p.inJail,
      bankrupt: p.bankrupt,
    }))
  );

  // Keep array length aligned if players change (e.g., new match)
  if (occupancyRef.current.length !== gameState.players.length) {
    occupancyRef.current = gameState.players.map((p) => ({
      tile: p.position,
      inJail: p.inJail,
      bankrupt: p.bankrupt,
    }));
  }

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
          isTopDown={isTopDown}
          diceAnimating={diceAnimating}
          moveTrace={gameState.lastMoveTrace}
          occupancyRef={occupancyRef}
          activePawnPosRef={activePawnPosRef}
          onAnimationChange={stableOnAnim}
          onPassedGo={onPawnPassedGo}
        />
      ))}
    </group>
  );
}
