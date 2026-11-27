import { useEffect, useRef, useState } from 'react';
import { formatRupiah } from '@shared/data/boardIndonesia';
import { getPlayerProperties } from '@shared/engine/rules';
import type { GameState, PlayerState } from '@shared/types/game';
import { getPawnMeta } from '../assets/manifest';
import { useGameStore } from '../store/gameStore';

function GearIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.3}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-4 h-4"
      aria-hidden="true"
    >
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function PlayerCornerCard({
  player,
  gameState,
  isActive,
  align,
}: {
  player: PlayerState | undefined;
  gameState: GameState;
  isActive: boolean;
  align: 'left' | 'right';
}) {
  if (!player) return null;
  const ownedCount = getPlayerProperties(gameState, player.id).length;
  const pawnMeta = getPawnMeta(player.pawn);
  const isRight = align === 'right';

  return (
    <div
      className={`pointer-events-auto flex items-center gap-2 px-2.5 py-1.5 rounded-2xl border-2 transition-all shadow-md min-w-[132px] max-w-[168px] ${
        isRight ? 'flex-row-reverse text-right' : 'flex-row text-left'
      } ${
        player.bankrupt
          ? 'bg-slate-200/80 border-slate-300 opacity-55'
          : isActive
          ? 'bg-amber-100/95 border-amber-400 ring-2 ring-amber-300/80 scale-[1.04]'
          : 'bg-white/92 border-white/90'
      }`}
    >
      <div
        className="w-8 h-8 rounded-xl shrink-0 flex items-center justify-center text-white font-display font-bold text-xs shadow-inner border-2 border-white"
        style={{ backgroundColor: player.color }}
        title={pawnMeta.name}
      >
        {player.name.slice(0, 2).toUpperCase()}
      </div>

      <div className="min-w-0 flex-1 leading-tight">
        <div className={`flex items-center gap-1 ${isRight ? 'justify-end' : 'justify-start'}`}>
          <span className="font-display font-bold text-xs text-slate-900 truncate">
            {player.name}
          </span>
          {player.inJail && (
            <span className="px-1 rounded bg-rose-500 text-white text-[9px] font-extrabold shrink-0">
              SEL
            </span>
          )}
          {player.bankrupt && (
            <span className="px-1 rounded bg-slate-600 text-white text-[9px] font-extrabold shrink-0">
              KO
            </span>
          )}
        </div>
        <div className="text-xs font-extrabold text-emerald-700">{formatRupiah(player.cash)}</div>
        <div className="text-[10px] font-bold text-slate-500">🏠 {ownedCount} aset</div>
      </div>
    </div>
  );
}

export function HudOverlay() {
  const {
    mode,
    gameState,
    localPlayerId,
    roomCode,
    cameraPreset,
    lowQuality,
    soundMuted,
    activeDrawer,
    inspectedTile,
    diceAnimating,
    pawnAnimating,
    errorBanner,
    clearError,
    setCameraPreset,
    toggleLowQuality,
    toggleSoundMuted,
    setActiveDrawer,
    dispatchIntent,
    leaveToLobby,
  } = useGameStore();

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const canControlCurrent =
    !diceAnimating &&
    !pawnAnimating &&
    currentPlayer &&
    !currentPlayer.isBot &&
    (mode !== 'online' || currentPlayer.id === localPlayerId);

  // Auto-End Turn Progress Bar
  const shouldAutoEnd =
    canControlCurrent &&
    gameState.phase === 'TILE_ACTION' &&
    !gameState.pendingTileAction &&
    !gameState.lastCard;
  const isAutoEndPaused = activeDrawer !== 'none' || inspectedTile !== null;
  const autoEndTotalMs = gameState.rolledDoublesThisTurn ? 1600 : 4200;

  const [autoEndRatio, setAutoEndRatio] = useState(1);
  const remainingMsRef = useRef(autoEndTotalMs);
  const pausedRef = useRef(isAutoEndPaused);
  pausedRef.current = isAutoEndPaused;
  const dispatchedAutoRef = useRef(false);

  useEffect(() => {
    if (!shouldAutoEnd) {
      setAutoEndRatio(1);
      dispatchedAutoRef.current = false;
      return;
    }

    remainingMsRef.current = autoEndTotalMs;
    setAutoEndRatio(1);
    dispatchedAutoRef.current = false;

    const interval = window.setInterval(() => {
      if (pausedRef.current || dispatchedAutoRef.current) return;
      remainingMsRef.current = Math.max(0, remainingMsRef.current - 50);
      setAutoEndRatio(remainingMsRef.current / autoEndTotalMs);
      if (remainingMsRef.current <= 0) {
        dispatchedAutoRef.current = true;
        clearInterval(interval);
        dispatchIntent({ type: 'END_TURN' });
      }
    }, 50);

    return () => clearInterval(interval);
  }, [shouldAutoEnd, autoEndTotalMs, gameState.turnCount, gameState.doublesCount, dispatchIntent]);

  const pTopLeft = gameState.players[0];
  const pTopRight = gameState.players[1];
  const pBottomLeft = gameState.players[2];
  const pBottomRight = gameState.players[3];
  const isSettingsOrLog = activeDrawer === 'settings' || activeDrawer === 'log';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between safe-hud">
      {/* TOP ROW: P1 (Top-Left) | Status + Settings Gear (Top-Center) | P2 (Top-Right) */}
      <div className="flex items-start justify-between gap-2">
        <PlayerCornerCard
          player={pTopLeft}
          gameState={gameState}
          isActive={pTopLeft?.id === currentPlayer?.id}
          align="left"
        />

        <div className="pointer-events-auto flex flex-col items-center gap-1">
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/92 border-2 border-amber-200 shadow text-xs font-bold text-slate-800">
              <span className="font-display text-sky-700">
                Ronde {gameState.round}
                {gameState.settings.fastMode ? `/${gameState.settings.maxRounds}` : ''}
              </span>
              <span className="text-slate-300">•</span>
              <span>
                Giliran:{' '}
                <strong style={{ color: currentPlayer?.color }}>{currentPlayer?.name}</strong>
              </span>
              {roomCode && (
                <span className="px-1.5 py-0.2 rounded-md bg-amber-200 text-amber-900 font-display text-[11px]">
                  #{roomCode}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setActiveDrawer(isSettingsOrLog ? 'none' : 'settings')}
              aria-label="Pengaturan & Riwayat"
              title="Pengaturan & Log"
              className={`chubby-btn w-9 h-9 rounded-full flex items-center justify-center border-b-4 shadow cursor-pointer ${
                isSettingsOrLog
                  ? 'bg-amber-400 text-amber-950 border-amber-600'
                  : 'bg-white/95 text-slate-700 border-slate-300 hover:bg-amber-50'
              }`}
            >
              <GearIcon />
            </button>
          </div>

          {errorBanner && (
            <button
              type="button"
              onClick={clearError}
              className="px-3 py-1 rounded-full bg-rose-500 text-white text-xs font-bold shadow cursor-pointer"
            >
              {errorBanner} (tutup)
            </button>
          )}
        </div>

        <PlayerCornerCard
          player={pTopRight}
          gameState={gameState}
          isActive={pTopRight?.id === currentPlayer?.id}
          align="right"
        />
      </div>

      {/* BOTTOM ROW: P3 (Bottom-Left) | Center Action Dock | P4 (Bottom-Right) */}
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-[132px] flex justify-start">
          <PlayerCornerCard
            player={pBottomLeft}
            gameState={gameState}
            isActive={pBottomLeft?.id === currentPlayer?.id}
            align="left"
          />
        </div>

        <div className="pointer-events-auto flex flex-col items-center gap-1.5">
          {/* Auto-End Turn Progress Bar */}
          {shouldAutoEnd && (
            <div className="chubby-card rounded-2xl px-3.5 py-2 w-60 flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-700">
                <span>
                  {isAutoEndPaused
                    ? '⏸ Dijeda saat menu terbuka'
                    : gameState.rolledDoublesThisTurn
                    ? '✨ Angka Kembar! Lempar lagi...'
                    : '⏱ Giliran selesai otomatis...'}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-[width] duration-75 ${
                    gameState.rolledDoublesThisTurn
                      ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                      : 'bg-gradient-to-r from-sky-400 to-emerald-500'
                  }`}
                  style={{ width: `${Math.round(autoEndRatio * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Bottom-Center Utility Buttons & Bot Status */}
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveDrawer(activeDrawer === 'properties' ? 'none' : 'properties')}
              className="chubby-btn px-3 py-2.5 rounded-2xl bg-white/95 text-slate-800 font-display font-bold text-xs border-b-4 border-slate-300 shadow cursor-pointer"
            >
              🏠 Properti
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer(activeDrawer === 'trade' ? 'none' : 'trade')}
              className="chubby-btn px-3 py-2.5 rounded-2xl bg-white/95 text-slate-800 font-display font-bold text-xs border-b-4 border-slate-300 shadow cursor-pointer"
            >
              🤝 Trade
            </button>

            {currentPlayer?.isBot && gameState.phase !== 'GAME_OVER' && (
              <div className="px-3.5 py-2.5 rounded-2xl bg-slate-900/80 text-white font-display font-bold text-xs shadow-lg">
                🤖 {getPawnMeta(currentPlayer.pawn).name} berpikir...
              </div>
            )}
          </div>
        </div>

        <div className="min-w-[132px] flex justify-end">
          <PlayerCornerCard
            player={pBottomRight}
            gameState={gameState}
            isActive={pBottomRight?.id === currentPlayer?.id}
            align="right"
          />
        </div>
      </div>

      {/* Unified Settings & Log Popover Modal */}
      {isSettingsOrLog && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-900/35 p-4"
          onClick={() => setActiveDrawer('none')}
        >
          <div
            className="chubby-card rounded-3xl max-w-md w-full p-4 flex flex-col gap-3 text-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveDrawer('settings')}
                  className={`px-3 py-1.5 rounded-xl font-display font-bold text-xs cursor-pointer ${
                    activeDrawer === 'settings'
                      ? 'bg-sky-500 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  ⚙️ Pengaturan
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDrawer('log')}
                  className={`px-3 py-1.5 rounded-xl font-display font-bold text-xs cursor-pointer ${
                    activeDrawer === 'log'
                      ? 'bg-sky-500 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  📜 Riwayat Log
                </button>
              </div>
              <button
                type="button"
                onClick={() => setActiveDrawer('none')}
                className="text-xs font-extrabold text-slate-500 px-2 py-1 cursor-pointer"
              >
                Tutup ✕
              </button>
            </div>

            {activeDrawer === 'settings' ? (
              <div className="space-y-3">
                <div>
                  <div className="text-[11px] font-extrabold text-slate-500 uppercase mb-1">
                    Sudut Kamera 3D
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['diorama', 'Diorama'],
                        ['follow', 'Ikuti Pion'],
                        ['top', 'Dari Atas'],
                      ] as const
                    ).map(([preset, label]) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCameraPreset(preset)}
                        className={`chubby-btn py-2 px-2 rounded-xl font-display font-bold text-xs border-b-4 cursor-pointer ${
                          cameraPreset === preset
                            ? 'bg-emerald-500 text-white border-emerald-700'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={toggleSoundMuted}
                    className="chubby-btn py-2.5 px-3 rounded-xl bg-white text-slate-800 font-display font-bold text-xs border-2 border-slate-200 border-b-4 cursor-pointer"
                  >
                    {soundMuted ? '🔇 Suara: Bisu' : '🔊 Suara: Aktif'}
                  </button>
                  <button
                    type="button"
                    onClick={toggleLowQuality}
                    className="chubby-btn py-2.5 px-3 rounded-xl bg-white text-slate-800 font-display font-bold text-xs border-2 border-slate-200 border-b-4 cursor-pointer"
                  >
                    {lowQuality ? '⚡ Grafis: Hemat' : '✨ Grafis: HD'}
                  </button>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-amber-200">
                  <span className="text-xs font-bold text-slate-500">
                    Stok Bank: 🏠 {gameState.housesRemaining} | 🏨 {gameState.hotelsRemaining}
                  </span>
                  <button
                    type="button"
                    onClick={leaveToLobby}
                    className="chubby-btn py-2 px-4 rounded-xl bg-rose-500 text-white font-display font-bold text-xs border-b-4 border-rose-700 cursor-pointer"
                  >
                    🚪 Keluar ke Lobby
                  </button>
                </div>
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto space-y-1 pr-1 text-xs font-bold text-slate-700">
                {[...gameState.logs].reverse().map((l) => (
                  <div key={l.id} className="px-2.5 py-1.5 rounded-xl bg-white border border-amber-100">
                    <span className="text-amber-700 mr-1">[R{l.round}]</span>
                    {l.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
