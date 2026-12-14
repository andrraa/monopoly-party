import { Suspense, lazy, useEffect, useState } from 'react';
import { GO_SALARY, formatRupiah, getTile } from '@shared/data/boardIndonesia';
import { useGameStore } from './store/gameStore';
import { AuctionModal } from './ui/AuctionModal';
import { GameOverModal } from './ui/GameOverModal';
import { HudOverlay } from './ui/HudOverlay';
import { LobbyScreen } from './ui/LobbyScreen';
import { FestivalLights } from './ui/PasarMalamArt';
import { PropertyDrawer } from './ui/PropertyDrawer';
import { RulesModal } from './ui/RulesModal';
import { TileActionModal } from './ui/TileActionModal';
import { TradeModal } from './ui/TradeModal';
import { shareRoomLink } from './utils/roomUrl';

const GameCanvas = lazy(() =>
  import('./scene/GameCanvas').then((m) => ({ default: m.GameCanvas }))
);

export function App() {
  const {
    screen,
    mode,
    roomCode,
    gameState,
    cameraPreset,
    cameraResetSeq,
    lowQuality,
    soundMuted,
    rollSeq,
    lastRollPower,
    diceAnimating,
    pawnAnimating,
    awaitingPawnMove,
    goBonusNotice,
    takeoverNotice,
    errorBanner,
    setCameraPreset,
    resetCamera,
    toggleSoundMuted,
    setActiveDrawer,
    setInspectedTile,
    setDiceAnimating,
    setPawnAnimating,
    handlePawnPassedGo,
    clearError,
    clearTakeoverNotice,
    leaveToLobby,
    tryRestoreOnlineSession,
  } = useGameStore();

  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);

  useEffect(() => {
    void tryRestoreOnlineSession();
  }, [tryRestoreOnlineSession]);

  if (screen === 'lobby') {
    return <LobbyScreen />;
  }

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const currentTile = currentPlayer ? getTile(currentPlayer.position) : null;

  const handleShare = async () => {
    if (!roomCode) return;
    const res = await shareRoomLink(roomCode);
    setShareFeedback(res === 'shared' ? 'Tautan dibagikan' : 'Tautan disalin');
    window.setTimeout(() => setShareFeedback(null), 2200);
  };

  return (
    <div className="relative min-h-[100dvh] w-full pb-8">
      <div className="relative max-w-[1320px] mx-auto px-3 sm:px-5">
        <FestivalLights />

        {/* Single-Line Board Topbar */}
        <header className="flex items-center justify-between gap-3 py-1.5 pb-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="font-display font-extrabold text-[1.25rem] leading-none text-[color:var(--cream)]">
              Monopoly <span className="text-[color:var(--kunyit)]">Party!</span>
            </div>
            {mode === 'online' && roomCode && (
              <button
                type="button"
                onClick={handleShare}
                className="pm-chip pm-transition min-h-[38px] px-3 py-1 text-[length:var(--text-sm)] font-bold text-[color:var(--kunyit)] hover:border-[var(--kunyit)] cursor-pointer tabular-nums"
              >
                {shareFeedback ?? `Ruang ${roomCode}`}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              className="pm-chip pm-transition min-h-[44px] px-3.5 py-1.5 text-[length:var(--text-sm)] font-bold text-[color:var(--kunyit)] hover:border-[var(--kunyit)] cursor-pointer"
            >
              Aturan
            </button>
            <button
              type="button"
              onClick={toggleSoundMuted}
              aria-pressed={!soundMuted}
              className="pm-chip pm-transition min-h-[44px] px-3.5 py-1.5 text-[length:var(--text-sm)] font-bold text-[color:var(--cream)] hover:border-[var(--kunyit)] cursor-pointer"
            >
              {soundMuted ? 'Suara mati' : 'Suara'}
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer('settings')}
              className="pm-chip pm-transition min-h-[44px] px-3.5 py-1.5 text-[length:var(--text-sm)] font-bold text-[color:var(--cream)] hover:border-[var(--kunyit)] cursor-pointer"
            >
              Pengaturan
            </button>
            <button
              type="button"
              onClick={leaveToLobby}
              className="pm-chip pm-transition min-h-[44px] px-3.5 py-1.5 text-[length:var(--text-sm)] font-bold text-[#ffd2cb] hover:border-[var(--brick)] cursor-pointer"
            >
              Kembali
            </button>
          </div>
        </header>

        {/* Main 2-Column Pasar Malam Board Layout */}
        <main className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
          {/* Left: Interactive 3D Board Viewport */}
          <section aria-label="Papan Monopoly 3D">
            <div className="pm-stage h-[min(510px,62dvh)] sm:h-[min(760px,calc(100dvh-134px))] min-h-[420px] sm:min-h-[500px] w-full">
              <Suspense
                fallback={
                  <div className="absolute inset-0 grid place-items-center text-[color:var(--muted)] font-display text-[length:var(--text-heading)]">
                    Memuat Papan Pasar Malam 3D...
                  </div>
                }
              >
                <GameCanvas
                  gameState={gameState}
                  cameraPreset={cameraPreset}
                  cameraResetSeq={cameraResetSeq}
                  lowQuality={lowQuality}
                  rollSeq={rollSeq}
                  rollPower={lastRollPower}
                  diceAnimating={diceAnimating}
                  pawnAnimating={pawnAnimating}
                  onSelectTile={setInspectedTile}
                  onDiceComplete={() => setDiceAnimating(false)}
                  onPawnAnimatingChange={setPawnAnimating}
                  onPawnPassedGo={handlePawnPassedGo}
                />
              </Suspense>

              {/* Top floating turn chip + camera controls (wraps cleanly on 390px mobile without overlapping) */}
              <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-center justify-between gap-2">
                {currentPlayer && currentTile && (
                  <div className="pm-chip px-3.5 py-1.5 font-display font-bold text-[length:var(--text-body)] text-[color:var(--cream)] max-w-full truncate">
                    {diceAnimating ? (
                      <>
                        Giliran <b className="text-[color:var(--kunyit)]">{currentPlayer.name}</b> — mengocok dadu...
                      </>
                    ) : pawnAnimating || awaitingPawnMove ? (
                      <>
                        Pion <b className="text-[color:var(--kunyit)]">{currentPlayer.name}</b> menuju{' '}
                        {currentTile.shortName}...
                      </>
                    ) : (
                      <>
                        Giliran <b className="text-[color:var(--kunyit)]">{currentPlayer.name}</b> di{' '}
                        {currentTile.shortName}
                      </>
                    )}
                  </div>
                )}

                <div className="pointer-events-auto flex items-center gap-1.5 ml-auto">
                  <div
                    className="flex bg-[rgba(6,17,36,0.84)] border border-[var(--line)] rounded-full p-0.5"
                    role="group"
                    aria-label="Sudut kamera papan"
                  >
                    <button
                      type="button"
                      aria-pressed={cameraPreset !== 'top'}
                      onClick={() => setCameraPreset('diorama')}
                      className={`pm-transition min-h-[44px] px-3 sm:px-3.5 rounded-full font-bold text-[length:var(--text-sm)] cursor-pointer ${
                        cameraPreset !== 'top'
                          ? 'bg-[var(--kunyit)] text-[#3a2703]'
                          : 'text-[color:var(--muted)] hover:text-[color:var(--cream)]'
                      }`}
                    >
                      Diorama
                    </button>
                    <button
                      type="button"
                      aria-pressed={cameraPreset === 'top'}
                      onClick={() => setCameraPreset('top')}
                      className={`pm-transition min-h-[44px] px-3 sm:px-3.5 rounded-full font-bold text-[length:var(--text-sm)] cursor-pointer ${
                        cameraPreset === 'top'
                          ? 'bg-[var(--kunyit)] text-[#3a2703]'
                          : 'text-[color:var(--muted)] hover:text-[color:var(--cream)]'
                      }`}
                    >
                      Dari Atas
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={resetCamera}
                    className="pm-transition min-h-[44px] px-3.5 rounded-full bg-[rgba(6,17,36,0.84)] border border-[var(--line)] text-[color:var(--cream)] font-bold text-[length:var(--text-sm)] hover:border-[var(--kunyit)] cursor-pointer"
                  >
                    Atur Ulang
                  </button>
                </div>
              </div>

              {/* GO Bonus Toast */}
              {goBonusNotice && (
                <div className="pointer-events-none absolute left-1/2 top-16 -translate-x-1/2 z-20 px-4 py-2 rounded-full bg-[var(--daun)] text-white font-display font-bold text-[length:var(--text-body)] shadow-xl tabular-nums">
                  +{formatRupiah(GO_SALARY)} {goBonusNotice.playerName} melewati MULAI
                </div>
              )}

              {/* Ownership Transfer / Ambil Alih Prominent Banner */}
              {takeoverNotice && (
                <div
                  role="status"
                  aria-live="assertive"
                  className="absolute left-3 right-3 top-16 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:min-w-[380px] sm:max-w-[90%] z-30 rounded-2xl bg-[rgba(10,22,44,0.95)] border-2 px-4 py-3 shadow-2xl flex items-center justify-between gap-3"
                  style={{ borderColor: takeoverNotice.toColor }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-4 h-4 rounded-full shrink-0 ring-2 ring-white/80"
                      style={{ backgroundColor: takeoverNotice.toColor }}
                    />
                    <div className="min-w-0">
                      <div className="font-display font-extrabold text-[1rem] text-[color:var(--kunyit)] leading-tight">
                        {takeoverNotice.kind === 'takeover'
                          ? `Ambil Alih! ${takeoverNotice.tileName}`
                          : `Kepemilikan Pindah: ${takeoverNotice.tileName}`}
                      </div>
                      <div className="text-[length:var(--text-sm)] text-[color:var(--cream)] leading-snug mt-0.5">
                        <b>{takeoverNotice.toName}</b>{' '}
                        {takeoverNotice.kind === 'takeover' ? 'mengambil alih dari' : 'menerima dari'}{' '}
                        <b>{takeoverNotice.fromName}</b>
                        {takeoverNotice.amount > 0 ? (
                          <span className="tabular-nums text-[color:var(--kunyit)] font-bold">
                            {' '}
                            ({formatRupiah(takeoverNotice.amount)})
                          </span>
                        ) : null}
                        {takeoverNotice.houses > 0 && (
                          <span className="text-[color:var(--muted)]">
                            {' '}
                            · {takeoverNotice.houses === 5 ? 'Hotel' : `${takeoverNotice.houses} rumah`} ikut berpindah
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={clearTakeoverNotice}
                    className="min-h-[44px] px-3 rounded-xl bg-[rgba(255,255,255,0.1)] text-[color:var(--cream)] font-bold text-[length:var(--text-sm)] hover:bg-[rgba(255,255,255,0.2)] cursor-pointer shrink-0"
                  >
                    Tutup
                  </button>
                </div>
              )}

              {/* Error Banner Toast */}
              {errorBanner && (
                <div className="absolute left-3 right-3 bottom-14 z-20 px-4 py-2.5 rounded-2xl bg-[var(--brick)] text-white text-[length:var(--text-sm)] font-bold flex items-center justify-between gap-2 shadow-xl">
                  <span>{errorBanner}</span>
                  <button
                    type="button"
                    onClick={clearError}
                    className="underline text-[color:var(--cream)] shrink-0 cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
              )}

              {/* Bottom-left interaction hint */}
              <div className="pm-chip pointer-events-none absolute left-3 bottom-3 z-10 px-3.5 py-1.5 text-[length:var(--text-sm)] text-[color:var(--muted)] hidden sm:block">
                Seret untuk memutar, cubit atau gulir untuk zoom, ketuk petak untuk detail
              </div>
            </div>
          </section>

          {/* Right: HUD, Action Card & Side Tabs */}
          <HudOverlay />
        </main>
      </div>

      {/* Game Modals */}
      <TileActionModal />
      <PropertyDrawer />
      <TradeModal />
      <AuctionModal />
      <GameOverModal />
      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
