import { JAIL_FINE, formatRupiah } from '@shared/data/boardIndonesia';
import { getPawnMeta } from '../assets/manifest';
import { useGameStore } from '../store/gameStore';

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
    !pawnAnimating &&
    currentPlayer &&
    !currentPlayer.isBot &&
    (mode !== 'online' || currentPlayer.id === localPlayerId);

  const cycleCamera = () => {
    const order = ['diorama', 'follow', 'top'] as const;
    const next = order[(order.indexOf(cameraPreset) + 1) % order.length];
    setCameraPreset(next);
  };

  const cameraLabel =
    cameraPreset === 'diorama' ? 'Diorama' : cameraPreset === 'follow' ? 'Ikuti' : 'Atas';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between safe-hud">
      {/* TOP BAR: Player Pills + Turn Info */}
      <div className="flex items-start justify-between gap-2">
        {/* Left Players (0, 2) */}
        <div className="flex flex-col gap-1.5 pointer-events-auto">
          {gameState.players
            .filter((_, i) => i % 2 === 0)
            .map((p) => {
              const active = p.id === currentPlayer?.id;
              return (
                <div
                  key={p.id}
                  className={`flex items-center gap-2 px-2.5 py-1 rounded-2xl border-2 transition-all shadow ${
                    p.bankrupt
                      ? 'bg-slate-200/80 border-slate-300 opacity-60'
                      : active
                      ? 'bg-amber-100/95 border-amber-400 scale-[1.03]'
                      : 'bg-white/90 border-white/80'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 border border-white shadow-sm"
                    style={{ backgroundColor: p.color }}
                  />
                  <div className="leading-tight min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="font-display font-bold text-xs text-slate-900 truncate max-w-[76px]">
                        {p.name}
                      </span>
                      {p.inJail && (
                        <span className="px-1 rounded bg-rose-500 text-white text-[9px] font-extrabold">
                          SEL
                        </span>
                      )}
                      {p.bankrupt && (
                        <span className="px-1 rounded bg-slate-600 text-white text-[9px] font-extrabold">
                          KO
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-extrabold text-emerald-700">
                      {formatRupiah(p.cash)}
                    </div>
                  </div>
                </div>
              );
            })}
        </div>

        {/* Center Status Pill */}
        <div className="pointer-events-auto flex flex-col items-center gap-1">
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 border-2 border-amber-200 shadow text-xs font-bold text-slate-800">
            <span className="font-display text-sky-700">
              Ronde {gameState.round}
              {gameState.settings.fastMode ? `/${gameState.settings.maxRounds}` : ''}
            </span>
            <span className="text-slate-300">•</span>
            <span>
              Giliran:{' '}
              <strong style={{ color: currentPlayer?.color }}>{currentPlayer?.name}</strong>
            </span>
            <span className="hidden sm:inline text-slate-300">•</span>
            <span className="hidden sm:inline text-[11px] text-slate-500">
              🏠 {gameState.housesRemaining} | 🏨 {gameState.hotelsRemaining}
            </span>
            {roomCode && (
              <span className="px-1.5 py-0.2 rounded-md bg-amber-200 text-amber-900 font-display text-[11px]">
                #{roomCode}
              </span>
            )}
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

        {/* Right Players (1, 3) */}
        <div className="flex flex-col gap-1.5 items-end pointer-events-auto">
          {gameState.players
            .filter((_, i) => i % 2 === 1)
            .map((p) => {
              const active = p.id === currentPlayer?.id;
              return (
                <div
                  key={p.id}
                  className={`flex items-center gap-2 px-2.5 py-1 rounded-2xl border-2 transition-all shadow ${
                    p.bankrupt
                      ? 'bg-slate-200/80 border-slate-300 opacity-60'
                      : active
                      ? 'bg-amber-100/95 border-amber-400 scale-[1.03]'
                      : 'bg-white/90 border-white/80'
                  }`}
                >
                  <div className="leading-tight text-right min-w-0">
                    <div className="flex items-center justify-end gap-1">
                      {p.inJail && (
                        <span className="px-1 rounded bg-rose-500 text-white text-[9px] font-extrabold">
                          SEL
                        </span>
                      )}
                      {p.bankrupt && (
                        <span className="px-1 rounded bg-slate-600 text-white text-[9px] font-extrabold">
                          KO
                        </span>
                      )}
                      <span className="font-display font-bold text-xs text-slate-900 truncate max-w-[76px]">
                        {p.name}
                      </span>
                    </div>
                    <div className="text-[11px] font-extrabold text-emerald-700">
                      {formatRupiah(p.cash)}
                    </div>
                  </div>
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 border border-white shadow-sm"
                    style={{ backgroundColor: p.color }}
                  />
                </div>
              );
            })}
        </div>
      </div>

      {/* BOTTOM BAR: Left Utility Dock & Right Thumb Action */}
      <div className="flex items-end justify-between gap-2">
        {/* Left Thumb Dock */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveDrawer(activeDrawer === 'properties' ? 'none' : 'properties')}
            className="chubby-btn px-3 py-2 rounded-2xl bg-white/95 text-slate-800 font-display font-bold text-xs border-b-4 border-slate-300 shadow cursor-pointer"
          >
            🏠 Properti
          </button>
          <button
            type="button"
            onClick={() => setActiveDrawer(activeDrawer === 'trade' ? 'none' : 'trade')}
            className="chubby-btn px-3 py-2 rounded-2xl bg-white/95 text-slate-800 font-display font-bold text-xs border-b-4 border-slate-300 shadow cursor-pointer"
          >
            🤝 Trade
          </button>
          <button
            type="button"
            onClick={cycleCamera}
            className="chubby-btn px-2.5 py-2 rounded-2xl bg-white/95 text-slate-800 font-display font-bold text-xs border-b-4 border-slate-300 shadow cursor-pointer"
          >
            📷 {cameraLabel}
          </button>
          <button
            type="button"
            onClick={() => setActiveDrawer(activeDrawer === 'log' ? 'none' : 'log')}
            className="chubby-btn px-2.5 py-2 rounded-2xl bg-white/95 text-slate-800 font-display font-bold text-xs border-b-4 border-slate-300 shadow cursor-pointer"
          >
            📜 Log
          </button>
          <button
            type="button"
            onClick={toggleSoundMuted}
            className="chubby-btn px-2.5 py-2 rounded-2xl bg-white/95 text-slate-800 font-display font-bold text-xs border-b-4 border-slate-300 shadow cursor-pointer"
            title="Suara"
          >
            {soundMuted ? '🔇' : '🔊'}
          </button>
          <button
            type="button"
            onClick={toggleLowQuality}
            className="chubby-btn px-2.5 py-2 rounded-2xl bg-white/95 text-slate-800 font-display font-bold text-xs border-b-4 border-slate-300 shadow cursor-pointer"
            title="Mode Grafis"
          >
            {lowQuality ? '⚡ Hemat' : '✨ HD'}
          </button>
          <button
            type="button"
            onClick={leaveToLobby}
            className="chubby-btn px-2.5 py-2 rounded-2xl bg-rose-100 text-rose-700 font-display font-bold text-xs border-b-4 border-rose-300 shadow cursor-pointer"
          >
            🚪 Keluar
          </button>
        </div>

        {/* Right Thumb Action Zone */}
        <div className="pointer-events-auto flex items-center gap-2">
          {canControlCurrent && gameState.phase === 'PRE_ROLL' && currentPlayer.inJail && (
            <>
              {currentPlayer.jailFreeCards > 0 && (
                <button
                  type="button"
                  onClick={() => dispatchIntent({ type: 'USE_JAIL_CARD' })}
                  className="chubby-btn py-3 px-3.5 rounded-2xl bg-sky-500 text-white font-display font-bold text-xs border-b-4 border-sky-700 shadow-lg cursor-pointer"
                >
                  Pakai Kartu Bebas
                </button>
              )}
              {currentPlayer.cash >= JAIL_FINE && (
                <button
                  type="button"
                  onClick={() => dispatchIntent({ type: 'PAY_JAIL_FINE' })}
                  className="chubby-btn py-3 px-3.5 rounded-2xl bg-amber-400 text-amber-950 font-display font-bold text-xs border-b-4 border-amber-600 shadow-lg cursor-pointer"
                >
                  Bayar {formatRupiah(JAIL_FINE)}
                </button>
              )}
            </>
          )}

          {canControlCurrent && gameState.phase === 'PRE_ROLL' && (
            <button
              type="button"
              onClick={() => dispatchIntent({ type: 'ROLL_DICE' })}
              className="chubby-btn min-w-[146px] py-3.5 px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-bold text-base border-b-4 border-emerald-700 shadow-xl cursor-pointer"
            >
              🎲 KOCOK DADU
            </button>
          )}

          {canControlCurrent &&
            gameState.phase === 'TILE_ACTION' &&
            !gameState.pendingTileAction &&
            !gameState.lastCard && (
              <button
                type="button"
                onClick={() => dispatchIntent({ type: 'END_TURN' })}
                className="chubby-btn min-w-[146px] py-3.5 px-5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-display font-bold text-base border-b-4 border-sky-700 shadow-xl cursor-pointer"
              >
                {gameState.rolledDoublesThisTurn ? '🎲 LEMPAR LAGI' : '✅ AKHIRI GILIRAN'}
              </button>
            )}

          {currentPlayer?.isBot && gameState.phase !== 'GAME_OVER' && (
            <div className="px-4 py-2.5 rounded-2xl bg-slate-900/80 text-white font-display font-bold text-xs shadow-lg">
              🤖 {getPawnMeta(currentPlayer.pawn).name} berpikir...
            </div>
          )}
        </div>
      </div>

      {/* Optional Compact Log Drawer */}
      {activeDrawer === 'log' && (
        <div className="pointer-events-auto fixed bottom-16 left-3 w-80 max-h-52 chubby-card rounded-2xl p-3 flex flex-col gap-1.5 z-30">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-sm text-slate-800">Riwayat Aksi</span>
            <button
              type="button"
              onClick={() => setActiveDrawer('none')}
              className="text-xs font-extrabold text-slate-500 cursor-pointer"
            >
              Tutup ✕
            </button>
          </div>
          <div className="overflow-y-auto space-y-1 pr-1 text-xs font-bold text-slate-700">
            {[...gameState.logs].reverse().map((l) => (
              <div key={l.id} className="px-2 py-1 rounded-lg bg-white/80 border border-amber-100">
                <span className="text-amber-700 mr-1">[R{l.round}]</span>
                {l.message}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
