import { useEffect, useRef, useState } from 'react';
import { JAIL_FINE, formatRupiah } from '@shared/data/boardIndonesia';
import { audioManager } from '../store/audioManager';
import { useGameStore } from '../store/gameStore';

export function DiceRollControl() {
  const {
    mode,
    gameState,
    localPlayerId,
    activeDrawer,
    inspectedTile,
    diceAnimating,
    pawnAnimating,
    dispatchIntent,
  } = useGameStore();

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const canControlCurrent =
    !diceAnimating &&
    !pawnAnimating &&
    Boolean(currentPlayer) &&
    !currentPlayer.isBot &&
    (mode !== 'online' || (Boolean(localPlayerId) && currentPlayer.id === localPlayerId));

  const visible =
    canControlCurrent &&
    gameState.phase === 'PRE_ROLL' &&
    activeDrawer === 'none' &&
    inspectedTile === null;

  const [isCharging, setIsCharging] = useState(false);
  const [chargePower, setChargePower] = useState(0.15);
  const chargingRef = useRef(false);
  const powerRef = useRef(0.15);
  const dirRef = useRef(1);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef(0);
  const lastTickSoundRef = useRef(0);

  const stopChargeLoop = () => {
    chargingRef.current = false;
    setIsCharging(false);
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => {
    if (!visible) {
      stopChargeLoop();
    }
    return () => stopChargeLoop();
  }, [visible]);

  if (!visible) return null;

  const startCharging = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!visible) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    audioManager.unlock();
    chargingRef.current = true;
    powerRef.current = 0.14;
    dirRef.current = 1;
    lastFrameRef.current = performance.now();
    lastTickSoundRef.current = 0;
    setIsCharging(true);
    setChargePower(0.14);

    const step = (now: number) => {
      if (!chargingRef.current) return;
      const dt = Math.min((now - lastFrameRef.current) / 1000, 0.05);
      lastFrameRef.current = now;

      let next = powerRef.current + dirRef.current * dt * 1.25;
      if (next >= 1) {
        next = 1;
        dirRef.current = -1;
      } else if (next <= 0.1) {
        next = 0.1;
        dirRef.current = 1;
      }
      powerRef.current = next;
      setChargePower(next);

      if (now - lastTickSoundRef.current > 120) {
        lastTickSoundRef.current = now;
        audioManager.playChargeTick(next);
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const releaseRoll = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!chargingRef.current) return;
    const finalPower = Math.max(0.18, powerRef.current);
    stopChargeLoop();
    dispatchIntent({ type: 'ROLL_DICE' }, undefined, finalPower);
  };

  const powerZoneLabel =
    chargePower >= 0.72 ? 'KUAT!' : chargePower >= 0.4 ? 'SEDANG' : 'PELAN';

  return (
    <div
      className="flex flex-col items-center gap-1.5 select-none pointer-events-auto"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Jail status guidance so players understand doubles roll vs fine */}
      {currentPlayer.inJail && !isCharging && (
        <div className="px-3 py-1 rounded-full bg-rose-600/95 text-white text-[10px] sm:text-[11px] font-bold shadow-md text-center max-w-[260px]">
          Di Penjara ({currentPlayer.jailTurns}/3) • Cari dadu KEMBAR untuk bebas, atau bayar denda
        </div>
      )}

      {/* Power Gauge floating above the button while charging */}
      {isCharging && (
        <div className="chubby-card rounded-2xl px-3 py-1.5 w-48 flex flex-col gap-1 shadow-xl">
          <div className="flex items-center justify-between text-[10px] font-extrabold">
            <span className="text-slate-700">TAHAN &amp; LEPAS!</span>
            <span
              className={
                chargePower >= 0.72
                  ? 'text-rose-600'
                  : chargePower >= 0.4
                  ? 'text-amber-600'
                  : 'text-emerald-600'
              }
            >
              {powerZoneLabel} ({Math.round(chargePower * 100)}%)
            </span>
          </div>
          <div className="relative h-3 w-full rounded-full bg-slate-200 overflow-hidden border border-slate-300">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500"
              style={{ width: `${Math.round(chargePower * 100)}%` }}
            />
            <div
              className="absolute top-0 bottom-0 w-1.5 bg-white shadow border border-slate-700 rounded-full -translate-x-1/2"
              style={{ left: `${Math.round(chargePower * 100)}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex items-center gap-1.5 whitespace-nowrap">
        {currentPlayer.inJail && currentPlayer.jailFreeCards > 0 && (
          <button
            type="button"
            onClick={() => dispatchIntent({ type: 'USE_JAIL_CARD' })}
            className="chubby-btn py-2 px-2.5 rounded-xl bg-sky-500 text-white font-display font-bold text-[11px] border-b-4 border-sky-700 shadow-lg cursor-pointer"
          >
            Kartu Bebas
          </button>
        )}
        {currentPlayer.inJail && currentPlayer.cash >= JAIL_FINE && (
          <button
            type="button"
            onClick={() => dispatchIntent({ type: 'PAY_JAIL_FINE' })}
            className="chubby-btn py-2 px-2.5 rounded-xl bg-amber-400 text-amber-950 font-display font-bold text-[11px] border-b-4 border-amber-600 shadow-lg cursor-pointer"
          >
            Bayar {formatRupiah(JAIL_FINE)}
          </button>
        )}

        <button
          type="button"
          onPointerDown={startCharging}
          onPointerUp={releaseRoll}
          onPointerCancel={stopChargeLoop}
          className={`chubby-btn min-w-[144px] py-2.5 px-4 rounded-2xl text-white font-display font-bold text-sm border-b-4 shadow-xl cursor-pointer select-none touch-none ${
            isCharging
              ? 'bg-amber-500 border-amber-700 scale-95'
              : 'bg-emerald-500 hover:bg-emerald-400 border-emerald-700'
          }`}
        >
          {isCharging
            ? '⚡ LEPAS DADU!'
            : currentPlayer.inJail
            ? `🎲 CARI KEMBAR (${currentPlayer.jailTurns + 1}/3)`
            : mode === 'pass_and_play'
            ? `🎲 ${currentPlayer.name}: KOCOK`
            : '🎲 TAHAN & KOCOK'}
        </button>
      </div>
    </div>
  );
}
