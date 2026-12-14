import { useEffect, useRef, useState } from 'react';
import { JAIL_FINE, formatRupiah } from '@shared/data/boardIndonesia';
import { audioManager } from '../store/audioManager';
import { useGameStore } from '../store/gameStore';

export function DiceRollControl() {
  const {
    mode,
    gameState,
    localPlayerId,
    diceAnimating,
    pawnAnimating,
    dispatchIntent,
  } = useGameStore();

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const isBusyAnimating = diceAnimating || pawnAnimating;

  const canControlCurrent =
    !isBusyAnimating &&
    Boolean(currentPlayer) &&
    !currentPlayer.isBot &&
    (mode !== 'online' || (Boolean(localPlayerId) && currentPlayer.id === localPlayerId));

  const [isCharging, setIsCharging] = useState(false);
  const [chargePower, setChargePower] = useState(0.5);
  const chargingRef = useRef(false);
  const powerRef = useRef(0.5);
  const dirRef = useRef(1);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef(0);
  const lastTickSoundRef = useRef(0);

  const stopChargeLoop = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    chargingRef.current = false;
    setIsCharging(false);
  };

  useEffect(() => {
    if (!canControlCurrent || gameState.phase !== 'PRE_ROLL') {
      stopChargeLoop();
    }
  }, [canControlCurrent, gameState.phase]);

  useEffect(() => () => stopChargeLoop(), []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!canControlCurrent || gameState.phase !== 'PRE_ROLL' || chargingRef.current) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);

    chargingRef.current = true;
    powerRef.current = 0.28;
    dirRef.current = 1;
    lastFrameRef.current = performance.now();
    lastTickSoundRef.current = 0;
    setChargePower(0.28);
    setIsCharging(true);
    audioManager.playChargeTick(0.28);

    const step = (now: number) => {
      if (!chargingRef.current) return;
      const dt = Math.min((now - lastFrameRef.current) / 1000, 0.05);
      lastFrameRef.current = now;

      let next = powerRef.current + dirRef.current * dt * 1.45;
      if (next >= 1) {
        next = 1;
        dirRef.current = -1;
      } else if (next <= 0.12) {
        next = 0.12;
        dirRef.current = 1;
      }
      powerRef.current = next;
      setChargePower(next);

      if (now - lastTickSoundRef.current > 115) {
        lastTickSoundRef.current = now;
        audioManager.playChargeTick(next);
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  const releaseRoll = () => {
    if (!chargingRef.current || !currentPlayer) return;
    const finalPower = powerRef.current;
    stopChargeLoop();
    dispatchIntent({ type: 'ROLL_DICE' }, currentPlayer.id, finalPower);
  };

  if (!currentPlayer) return null;

  // Busy animating dice or pawn walk
  if (isBusyAnimating) {
    return (
      <button
        type="button"
        disabled
        className="pm-cta-brick w-full mt-3 rounded-2xl py-3.5 text-[1.25rem] opacity-60 cursor-wait"
      >
        {diceAnimating ? 'DADU BERGULIR...' : 'PION BERJALAN...'}
      </button>
    );
  }

  // Bot or remote player turn
  if (!canControlCurrent) {
    return (
      <button
        type="button"
        disabled
        className="pm-surface w-full mt-3 rounded-2xl py-3.5 font-display font-bold text-[1.1rem] text-[color:var(--muted)] cursor-default"
      >
        Menunggu {currentPlayer.name}...
      </button>
    );
  }

  // Phase: PRE_ROLL
  if (gameState.phase === 'PRE_ROLL') {
    return (
      <div className="mt-3 space-y-2.5">
        {currentPlayer.inJail && (
          <div className="pm-surface p-3 text-[length:var(--text-sm)] text-[color:var(--muted)] space-y-2">
            <div>
              Di sel ({currentPlayer.jailTurns}/3). Kocok angka kembar untuk bebas, atau pilih opsi di bawah.
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={currentPlayer.cash < JAIL_FINE}
                onClick={() => dispatchIntent({ type: 'PAY_JAIL_FINE' }, currentPlayer.id)}
                className="pm-transition min-h-[44px] flex-1 px-3 rounded-xl bg-[var(--kunyit)] text-[#3a2703] font-bold text-[length:var(--text-sm)] disabled:opacity-45 cursor-pointer"
              >
                Bayar {formatRupiah(JAIL_FINE)}
              </button>
              {currentPlayer.jailFreeCards > 0 && (
                <button
                  type="button"
                  onClick={() => dispatchIntent({ type: 'USE_JAIL_CARD' }, currentPlayer.id)}
                  className="pm-transition min-h-[44px] flex-1 px-3 rounded-xl bg-[var(--daun)] text-white font-bold text-[length:var(--text-sm)] cursor-pointer"
                >
                  Pakai Kartu Bebas Penjara
                </button>
              )}
            </div>
          </div>
        )}

        {isCharging && (
          <div className="pm-surface px-3 py-2">
            <div className="flex items-center justify-between text-[length:var(--text-sm)] font-bold text-[color:var(--cream)] mb-1.5">
              <span>Tenaga lemparan</span>
              <span className="tabular-nums text-[color:var(--kunyit)]">
                {Math.round(chargePower * 100)}%
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#061124] overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.round(chargePower * 100)}%`,
                  background:
                    chargePower > 0.72
                      ? 'var(--brick)'
                      : chargePower > 0.42
                      ? 'var(--kunyit)'
                      : 'var(--daun)',
                }}
              />
            </div>
          </div>
        )}

        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerUp={releaseRoll}
          onPointerCancel={stopChargeLoop}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              dispatchIntent({ type: 'ROLL_DICE' }, currentPlayer.id, 0.65);
            }
          }}
          className="pm-cta-brick w-full rounded-2xl py-3.5 text-[1.28rem] tracking-[0.02em] select-none touch-none cursor-pointer"
        >
          {isCharging
            ? 'LEPAS UNTUK LEMPAR'
            : currentPlayer.inJail
            ? 'KOCOK CARI KEMBAR'
            : 'KOCOK DADU'}
        </button>
      </div>
    );
  }

  // Phase: TILE_ACTION (ready to end turn when no pending tile modal/card blocks it)
  if (gameState.phase === 'TILE_ACTION' && !gameState.pendingTileAction && !gameState.lastCard) {
    return (
      <button
        type="button"
        onClick={() => dispatchIntent({ type: 'END_TURN' }, currentPlayer.id)}
        className="pm-cta-daun w-full mt-3 rounded-2xl py-3.5 text-[1.25rem] tracking-[0.02em] cursor-pointer"
      >
        AKHIRI GILIRAN
      </button>
    );
  }

  // Pending card / property / auction / debt / trade modal active
  return (
    <button
      type="button"
      disabled
      className="pm-surface w-full mt-3 rounded-2xl py-3.5 font-display font-bold text-[1.05rem] text-[color:var(--kunyit)] cursor-default"
    >
      Selesaikan kartu yang tampil
    </button>
  );
}
