import { useEffect, useRef, useState } from 'react';
import { GO_SALARY, GROUP_COLORS, formatRupiah, getTile } from '@shared/data/boardIndonesia';
import { calculateNetWorth, getPlayerProperties } from '@shared/engine/rules';
import type { GameLogEntry, GameState, PaymentNotice, PlayerState } from '@shared/types/game';
import { getPawnMeta } from '../assets/manifest';
import type { CameraPreset } from '../scene/GameCanvas';
import { audioManager } from '../store/audioManager';
import { useGameStore } from '../store/gameStore';
import {
  isFullscreen,
  isFullscreenSupported,
  needsIosHomeScreenFullscreen,
  subscribeFullscreenChange,
  toggleFullscreen,
} from '../utils/fullscreen';
import { shareRoomLink } from '../utils/roomUrl';

const CAMERA_CYCLE: CameraPreset[] = ['diorama', 'follow', 'top'];
const CAMERA_LABELS: Record<CameraPreset, string> = {
  diorama: 'Diorama',
  follow: 'Ikuti',
  top: 'Atas',
};

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4" aria-hidden="true">
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function FullscreenIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4" aria-hidden="true">
      {active ? (
        <>
          <path d="M8 3v3a2 2 0 0 1-2 2H3" />
          <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
          <path d="M3 16h3a2 2 0 0 1 2 2v3" />
          <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
        </>
      ) : (
        <>
          <path d="M3 7V5a2 2 0 0 1 2-2h2" />
          <path d="M17 3h2a2 2 0 0 1 2 2v2" />
          <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
          <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
        </>
      )}
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4" aria-hidden="true">
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  );
}

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4" aria-hidden="true">
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
    </svg>
  );
}

function SwapIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4" aria-hidden="true">
      <path d="m16 3 4 4-4 4" />
      <path d="M20 7H4" />
      <path d="m8 21-4-4 4-4" />
      <path d="M4 17h16" />
    </svg>
  );
}

function HistoryIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4" aria-hidden="true">
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function PlayerRosterChip({
  player,
  displayedCash,
  gameState,
  isActive,
  isLocal,
  onInspect,
}: {
  player: PlayerState;
  displayedCash: number;
  gameState: GameState;
  isActive: boolean;
  isLocal: boolean;
  onInspect: () => void;
}) {
  const ownedIndices = getPlayerProperties(gameState, player.id);
  const dotColors = ownedIndices.slice(0, 5).map((idx) => {
    const t = getTile(idx);
    return t.group ? GROUP_COLORS[t.group] : '#64748B';
  });

  return (
    <button
      type="button"
      onClick={onInspect}
      className={`pointer-events-auto chubby-btn flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-2xl border-2 text-left transition-all shadow-sm shrink-0 cursor-pointer ${
        player.bankrupt
          ? 'bg-slate-200/85 border-slate-300 opacity-55'
          : isActive
          ? 'bg-amber-50/96 border-amber-400 ring-2 ring-amber-300/75 shadow-md'
          : 'bg-white/90 border-white/90 hover:bg-white'
      }`}
    >
      <div className="relative shrink-0">
        <div
          className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-white font-display font-bold text-[11px] border-2 border-white shadow-inner"
          style={{ backgroundColor: player.color }}
        >
          {player.name.slice(0, 2).toUpperCase()}
        </div>
        {isActive && !player.bankrupt && (
          <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white animate-pulse" />
        )}
      </div>

      <div className="min-w-0 leading-tight">
        <div className="flex items-center gap-1">
          <span className="font-display font-bold text-[11px] sm:text-xs text-slate-900 truncate max-w-[66px] sm:max-w-[92px]">
            {player.name}
          </span>
          {isLocal && (
            <span className="px-1 rounded bg-sky-500 text-white text-[8px] font-extrabold shrink-0">
              MU
            </span>
          )}
          {!player.isBot && !player.connected && (
            <span className="px-1 rounded bg-rose-200 text-rose-800 text-[8px] font-extrabold shrink-0">
              OFF
            </span>
          )}
          {player.inJail && (
            <span className="px-1 rounded bg-rose-500 text-white text-[8px] font-extrabold shrink-0">
              SEL
            </span>
          )}
          {player.bankrupt && (
            <span className="px-1 rounded bg-slate-600 text-white text-[8px] font-extrabold shrink-0">
              KO
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 mt-0.5">
          <span className="text-[11px] font-extrabold text-emerald-700 tabular-nums">
            {formatRupiah(displayedCash)}
          </span>
          {dotColors.length > 0 && (
            <div className="hidden xs:flex sm:flex items-center gap-0.5">
              {dotColors.map((color, i) => (
                <span
                  key={i}
                  className="w-1.5 h-1.5 rounded-full border border-black/15"
                  style={{ backgroundColor: color }}
                />
              ))}
              {ownedIndices.length > 5 && (
                <span className="text-[9px] font-extrabold text-slate-500">
                  +{ownedIndices.length - 5}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </button>
  );
}

function getLogToneClass(kind: GameLogEntry['kind']): string {
  if (kind === 'alert' || kind === 'jail') return 'bg-rose-50/95 border-rose-300 text-rose-900';
  if (kind === 'money') return 'bg-emerald-50/95 border-emerald-300 text-emerald-900';
  if (kind === 'property') return 'bg-sky-50/95 border-sky-300 text-sky-900';
  if (kind === 'card') return 'bg-amber-50/95 border-amber-300 text-amber-950';
  return 'bg-white/92 border-amber-200 text-slate-800';
}

export function HudOverlay() {
  const {
    mode,
    gameState,
    localPlayerId,
    roomCode,
    netStatus,
    cameraPreset,
    lowQuality,
    soundMuted,
    activeDrawer,
    inspectedTile,
    diceAnimating,
    pawnAnimating,
    displayCash,
    goBonusNotice,
    errorBanner,
    clearError,
    setCameraPreset,
    toggleLowQuality,
    toggleSoundMuted,
    setActiveDrawer,
    setInspectedTile,
    dispatchIntent,
    leaveToLobby,
  } = useGameStore();

  const [fsActive, setFsActive] = useState(() => isFullscreen());
  const [showSafariFsGuide, setShowSafariFsGuide] = useState(false);
  const [inspectedPlayerId, setInspectedPlayerId] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [visibleLogId, setVisibleLogId] = useState<number | null>(null);
  const [turnFlashText, setTurnFlashText] = useState<string | null>(null);
  const [activePaymentNotice, setActivePaymentNotice] = useState<PaymentNotice | null>(null);
  const lastShownPaymentIdRef = useRef<number>(gameState.lastPayment?.id ?? 0);
  const canFullscreen = isFullscreenSupported();
  const isIosFsFallback = needsIosHomeScreenFullscreen();

  useEffect(() => subscribeFullscreenChange(setFsActive), []);

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const localPlayer =
    mode === 'online'
      ? gameState.players.find((p) => p.id === localPlayerId)
      : currentPlayer;
  const localOwnedCount = localPlayer ? getPlayerProperties(gameState, localPlayer.id).length : 0;

  const canControlCurrent =
    !diceAnimating &&
    !pawnAnimating &&
    Boolean(currentPlayer) &&
    !currentPlayer.isBot &&
    (mode !== 'online' || (Boolean(localPlayerId) && currentPlayer.id === localPlayerId));

  // Show player-to-player payment notification once dice/pawn finish landing
  useEffect(() => {
    const payment = gameState.lastPayment;
    if (!payment || diceAnimating || pawnAnimating) return;
    if (payment.id <= lastShownPaymentIdRef.current) return;
    lastShownPaymentIdRef.current = payment.id;
    setActivePaymentNotice(payment);
    audioManager.play('coinPay');

    const timer = window.setTimeout(() => {
      setActivePaymentNotice((prev) => (prev?.id === payment.id ? null : prev));
    }, 4800);
    return () => clearTimeout(timer);
  }, [gameState.lastPayment, diceAnimating, pawnAnimating]);

  // Show latest event briefly as a live tabletop ticker ONLY after dice/pawn animations finish
  const latestLog = gameState.logs[gameState.logs.length - 1];
  const lastShownLogIdRef = useRef<number>(latestLog?.id ?? 0);
  useEffect(() => {
    if (!latestLog || diceAnimating || pawnAnimating) return;
    if (latestLog.id <= lastShownLogIdRef.current) return;
    lastShownLogIdRef.current = latestLog.id;
    setVisibleLogId(latestLog.id);
    const timer = window.setTimeout(() => {
      setVisibleLogId((prev) => (prev === latestLog.id ? null : prev));
    }, 4200);
    return () => clearTimeout(timer);
  }, [latestLog?.id, diceAnimating, pawnAnimating]);

  // Brief non-blocking turn notification ONLY when it is truly PRE_ROLL & your turn (clears immediately on roll/turn change!)
  const lastTurnBannerKeyRef = useRef<string>('');
  useEffect(() => {
    const isMineOnline =
      mode === 'online' && Boolean(localPlayerId) && currentPlayer?.id === localPlayerId;
    const isTurnStartReady =
      !diceAnimating &&
      !pawnAnimating &&
      gameState.phase === 'PRE_ROLL' &&
      Boolean(currentPlayer) &&
      !currentPlayer.isBot &&
      (isMineOnline || mode === 'pass_and_play');

    if (!isTurnStartReady || !currentPlayer) {
      setTurnFlashText(null);
      return;
    }

    const key = `${gameState.turnCount}:${currentPlayer.id}`;
    if (lastTurnBannerKeyRef.current === key) {
      return;
    }
    lastTurnBannerKeyRef.current = key;

    setTurnFlashText(
      isMineOnline ? 'Giliranmu! Tahan tombol dadu' : `Giliran ${currentPlayer.name}`
    );
    const timer = window.setTimeout(() => setTurnFlashText(null), 1800);
    return () => {
      clearTimeout(timer);
      setTurnFlashText(null);
    };
  }, [
    gameState.phase,
    gameState.turnCount,
    currentPlayer?.id,
    currentPlayer?.isBot,
    currentPlayer?.name,
    mode,
    localPlayerId,
    diceAnimating,
    pawnAnimating,
  ]);

  // Auto-End Turn Progress Bar
  const shouldAutoEnd =
    canControlCurrent &&
    gameState.phase === 'TILE_ACTION' &&
    !gameState.pendingTileAction &&
    !gameState.lastCard;
  const isAutoEndPaused =
    activeDrawer !== 'none' || inspectedTile !== null || inspectedPlayerId !== null;
  const autoEndTotalMs = gameState.rolledDoublesThisTurn ? 1600 : 4200;

  const [autoEndRatio, setAutoEndRatio] = useState(1);
  const remainingMsRef = useRef(autoEndTotalMs);
  const pausedRef = useRef(isAutoEndPaused);
  pausedRef.current = isAutoEndPaused;
  const dispatchedAutoRef = useRef(false);

  const finishTurnNow = () => {
    const latest = useGameStore.getState();
    const active = latest.gameState.players[latest.gameState.currentPlayerIndex];
    const stillValid =
      active &&
      !active.isBot &&
      !latest.diceAnimating &&
      !latest.pawnAnimating &&
      latest.gameState.phase === 'TILE_ACTION' &&
      !latest.gameState.pendingTileAction &&
      !latest.gameState.lastCard &&
      (latest.mode !== 'online' || (Boolean(latest.localPlayerId) && active.id === latest.localPlayerId));

    if (!stillValid) return;
    dispatchedAutoRef.current = true;
    latest.dispatchIntent({ type: 'END_TURN' });
  };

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
        clearInterval(interval);
        finishTurnNow();
      }
    }, 50);

    return () => clearInterval(interval);
  }, [shouldAutoEnd, autoEndTotalMs, gameState.turnCount, gameState.doublesCount]);

  const cycleCamera = () => {
    const nextIdx = (CAMERA_CYCLE.indexOf(cameraPreset) + 1) % CAMERA_CYCLE.length;
    setCameraPreset(CAMERA_CYCLE[nextIdx]);
  };

  const handleShareLink = async () => {
    if (!roomCode) return;
    const res = await shareRoomLink(roomCode);
    if (res === 'shared' || res === 'copied') {
      setShareFeedback(res === 'shared' ? 'Link dibagikan' : 'Link tersalin');
      window.setTimeout(() => setShareFeedback(null), 2000);
    }
  };

  const isSettingsOrLog = activeDrawer === 'settings' || activeDrawer === 'log';
  const inspectedPlayer = inspectedPlayerId
    ? gameState.players.find((p) => p.id === inspectedPlayerId) ?? null
    : null;

  const statusLabel = (() => {
    if (gameState.phase === 'GAME_OVER') return 'Permainan selesai';
    if (gameState.phase === 'DEBT_RESOLUTION') return 'Pelunasan tagihan';
    if (!currentPlayer) return '';
    if (diceAnimating || pawnAnimating) return `${currentPlayer.name} melangkah...`;
    if (currentPlayer.isBot) return `${currentPlayer.name} berpikir...`;
    if (mode === 'online' && currentPlayer.id !== localPlayerId) {
      if (gameState.pendingTileAction?.kind === 'UPGRADE_PROPERTY') {
        return `${currentPlayer.name} membangun properti...`;
      }
      if (gameState.pendingTileAction?.kind === 'TAKEOVER_PROPERTY') {
        return `${currentPlayer.name} memilih ambil alih...`;
      }
      return gameState.pendingTileAction
        ? `${currentPlayer.name} memilih properti...`
        : `Giliran ${currentPlayer.name}`;
    }
    if (gameState.phase === 'PRE_ROLL') {
      return mode === 'pass_and_play' ? `Giliran ${currentPlayer.name}` : 'Giliranmu • Lempar dadu';
    }
    if (gameState.pendingTileAction?.kind === 'UPGRADE_PROPERTY') return 'Upgrade atau bangun Landmark';
    if (gameState.pendingTileAction?.kind === 'TAKEOVER_PROPERTY') return 'Ambil alih kota atau lewati';
    if (gameState.pendingTileAction) return 'Beli kota atau lewati';
    return 'Giliranmu';
  })();

  const isMyActiveTurn =
    Boolean(currentPlayer) &&
    !currentPlayer.isBot &&
    (mode !== 'online' || (Boolean(localPlayerId) && currentPlayer.id === localPlayerId));

  const paymentPayer = activePaymentNotice
    ? gameState.players.find((p) => p.id === activePaymentNotice.fromPlayerId)
    : null;
  const paymentReceiver =
    activePaymentNotice && activePaymentNotice.toPlayerId !== 'ALL_OTHERS'
      ? gameState.players.find((p) => p.id === activePaymentNotice.toPlayerId)
      : null;
  const paymentPerspective = (() => {
    if (!activePaymentNotice || mode !== 'online' || !localPlayerId) return 'neutral' as const;
    if (activePaymentNotice.fromPlayerId === localPlayerId) return 'paid' as const;
    if (
      activePaymentNotice.toPlayerId === localPlayerId ||
      activePaymentNotice.toPlayerId === 'ALL_OTHERS'
    ) {
      return 'received' as const;
    }
    return 'neutral' as const;
  })();

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between safe-hud">
      {/* TOP BAR: Unified Horizontal Player Roster Strip + Compact Utility Controls */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 min-w-0">
            {gameState.players.map((p) => (
              <PlayerRosterChip
                key={p.id}
                player={p}
                displayedCash={displayCash[p.id] ?? p.cash}
                gameState={gameState}
                isActive={p.id === currentPlayer?.id}
                isLocal={mode === 'online' && p.id === localPlayerId}
                onInspect={() => setInspectedPlayerId(p.id)}
              />
            ))}
          </div>

          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 shrink-0">
            <div className="px-2.5 py-1.5 rounded-full bg-white/92 border-2 border-amber-200 shadow-sm font-display font-bold text-[11px] sm:text-xs text-sky-800 tabular-nums">
              R{gameState.round}
              {gameState.settings.fastMode ? `/${gameState.settings.maxRounds}` : ''}
            </div>

            <button
              type="button"
              onClick={cycleCamera}
              aria-label={`Kamera: ${CAMERA_LABELS[cameraPreset]}`}
              title={`Kamera: ${CAMERA_LABELS[cameraPreset]}`}
              className="chubby-btn h-9 px-2.5 rounded-full bg-white/95 text-slate-700 border-b-4 border-slate-300 hover:bg-amber-50 shadow flex items-center gap-1 text-[11px] font-display font-bold cursor-pointer"
            >
              <CameraIcon />
              <span className="hidden md:inline">{CAMERA_LABELS[cameraPreset]}</span>
            </button>

            {(canFullscreen || isIosFsFallback) && (
              <button
                type="button"
                onClick={() => {
                  if (canFullscreen) void toggleFullscreen(true);
                  else setShowSafariFsGuide(true);
                }}
                aria-label={fsActive ? 'Keluar Layar Penuh' : 'Layar Penuh'}
                title={fsActive ? 'Keluar Layar Penuh' : 'Layar Penuh'}
                className={`chubby-btn w-9 h-9 rounded-full flex items-center justify-center border-b-4 shadow cursor-pointer ${
                  fsActive
                    ? 'bg-sky-500 text-white border-sky-700'
                    : 'bg-white/95 text-slate-700 border-slate-300 hover:bg-sky-50'
                }`}
              >
                <FullscreenIcon active={fsActive} />
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveDrawer(isSettingsOrLog ? 'none' : 'settings')}
              aria-label="Pengaturan & Riwayat"
              title="Pengaturan & Riwayat"
              className={`chubby-btn w-9 h-9 rounded-full flex items-center justify-center border-b-4 shadow cursor-pointer ${
                isSettingsOrLog
                  ? 'bg-amber-400 text-amber-950 border-amber-600'
                  : 'bg-white/95 text-slate-700 border-slate-300 hover:bg-amber-50'
              }`}
            >
              <GearIcon />
            </button>
          </div>
        </div>

        {/* Floating Top-Center Notification Stack: Payment Toast, Auto-End Bar, Turn Status */}
        <div className="flex flex-col items-center gap-1">
          {mode === 'online' && netStatus !== 'connected' && (
            <div className="pointer-events-auto px-3 py-0.5 rounded-full bg-amber-500 text-white text-[11px] font-bold shadow">
              Menghubungkan ulang ke room...
            </div>
          )}

          {errorBanner && (
            <button
              type="button"
              onClick={clearError}
              className="pointer-events-auto px-3 py-1 rounded-full bg-rose-500 text-white text-xs font-bold shadow cursor-pointer max-w-[300px] truncate"
            >
              {errorBanner} (tutup)
            </button>
          )}

          {goBonusNotice && (
            <div className="px-4 py-1.5 rounded-full bg-emerald-500 text-white font-display font-bold text-xs sm:text-sm shadow-lg border-2 border-amber-200">
              +{formatRupiah(GO_SALARY)} • {goBonusNotice.playerName} melewati MULAI!
            </div>
          )}

          {/* Dedicated Player-to-Player Payment Notification Card */}
          {activePaymentNotice && paymentPayer && (
            <button
              type="button"
              onClick={() => setActivePaymentNotice(null)}
              className={`pointer-events-auto flex items-center gap-2.5 px-3.5 py-2 rounded-2xl border-2 shadow-lg max-w-[88vw] sm:max-w-md text-left cursor-pointer ${
                paymentPerspective === 'paid'
                  ? 'bg-rose-50/96 border-rose-400 text-rose-950'
                  : paymentPerspective === 'received'
                  ? 'bg-emerald-50/96 border-emerald-400 text-emerald-950'
                  : 'bg-amber-50/96 border-amber-400 text-slate-900'
              }`}
            >
              <div className="flex items-center -space-x-1.5 shrink-0">
                <span
                  className="w-6 h-6 rounded-full border-2 border-white flex items-center justify-center text-[10px] font-display font-bold text-white shadow-sm"
                  style={{ backgroundColor: paymentPayer.color }}
                >
                  {paymentPayer.name.slice(0, 1).toUpperCase()}
                </span>
                <span
                  className="w-6 h-6 rounded-full border-2 border-white flex items-center justify-center text-[10px] font-display font-bold text-white shadow-sm"
                  style={{ backgroundColor: paymentReceiver?.color ?? '#0EA5E9' }}
                >
                  {paymentReceiver ? paymentReceiver.name.slice(0, 1).toUpperCase() : '★'}
                </span>
              </div>

              <div className="min-w-0 flex-1 leading-tight">
                <div className="text-[11px] sm:text-xs font-extrabold truncate">
                  {paymentPayer.name}{' '}
                  <span className="opacity-65">→</span>{' '}
                  {paymentReceiver ? paymentReceiver.name : 'Semua Pemain'}
                </div>
                <div className="text-[10px] sm:text-[11px] font-bold opacity-80 truncate">
                  {activePaymentNotice.reason}
                  {activePaymentNotice.buildingSummary
                    ? ` • ${activePaymentNotice.buildingSummary}`
                    : ''}
                </div>
              </div>

              <div
                className={`font-display font-bold text-sm sm:text-base tabular-nums shrink-0 ${
                  paymentPerspective === 'paid'
                    ? 'text-rose-600'
                    : paymentPerspective === 'received'
                    ? 'text-emerald-600'
                    : 'text-amber-700'
                }`}
              >
                {paymentPerspective === 'paid'
                  ? `-${formatRupiah(activePaymentNotice.amount)}`
                  : paymentPerspective === 'received'
                  ? `+${formatRupiah(activePaymentNotice.amount)}`
                  : formatRupiah(activePaymentNotice.amount)}
              </div>
            </button>
          )}

          {/* Auto-End Turn Strip (positioned below top bar so bottom board stays 100% clear) */}
          {shouldAutoEnd && (
            <div className="pointer-events-auto chubby-card rounded-2xl px-3 py-1.5 w-64 max-w-[82vw] flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-slate-700">
                <span className="truncate">
                  {isAutoEndPaused
                    ? 'Dijeda saat menu terbuka'
                    : gameState.rolledDoublesThisTurn
                    ? 'Angka Kembar! Lempar lagi...'
                    : 'Giliran selesai otomatis...'}
                </span>
                <button
                  type="button"
                  onClick={finishTurnNow}
                  className="chubby-btn px-2.5 py-0.5 rounded-lg bg-emerald-500 text-white font-display text-[11px] font-bold border-b-2 border-emerald-700 cursor-pointer shrink-0"
                >
                  {gameState.rolledDoublesThisTurn ? 'Lempar' : 'Selesai'}
                </button>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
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

          {turnFlashText && !errorBanner && !activePaymentNotice && (
            <div className="px-4 py-1 rounded-full bg-emerald-500 text-white font-display font-bold text-xs sm:text-sm shadow-lg border-2 border-white/80">
              {turnFlashText}
            </div>
          )}

          {!turnFlashText &&
            !errorBanner &&
            !activePaymentNotice &&
            !shouldAutoEnd &&
            (latestLog && visibleLogId === latestLog.id ? (
              <button
                type="button"
                onClick={() => setActiveDrawer('log')}
                className={`pointer-events-auto px-3 py-1 rounded-full border text-[11px] sm:text-xs font-bold shadow-sm max-w-[76vw] sm:max-w-md truncate cursor-pointer ${getLogToneClass(
                  latestLog.kind
                )}`}
              >
                {latestLog.message}
              </button>
            ) : statusLabel ? (
              <div className="px-3 py-1 rounded-full bg-white/85 border border-amber-200 shadow-sm flex items-center gap-1.5 text-[11px] font-display font-bold text-slate-700">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isMyActiveTurn ? 'animate-pulse' : ''
                  }`}
                  style={{ backgroundColor: currentPlayer?.color ?? '#0EA5E9' }}
                />
                <span>{statusLabel}</span>
              </div>
            ) : null)}
        </div>
      </div>

      {/* RIGHT-SIDE VERTICAL ACTION RAIL: Sits on the open right margin so the bottom of the 3D board is never covered */}
      <div
        className="pointer-events-auto fixed top-1/2 -translate-y-1/2 flex flex-col gap-1.5 p-1.5 rounded-3xl bg-amber-50/90 backdrop-blur-md border-2 border-amber-200 shadow-lg"
        style={{ right: 'max(8px, env(safe-area-inset-right))' }}
      >
        <button
          type="button"
          onClick={() => setActiveDrawer(activeDrawer === 'properties' ? 'none' : 'properties')}
          aria-label="Properti"
          className={`chubby-btn relative w-12 h-12 sm:w-14 sm:h-13 rounded-2xl flex flex-col items-center justify-center gap-0.5 font-display font-bold text-[10px] cursor-pointer ${
            activeDrawer === 'properties'
              ? 'bg-sky-500 text-white'
              : 'bg-white text-slate-800 border border-slate-200 hover:bg-sky-50'
          }`}
        >
          <HomeIcon />
          <span>Aset</span>
          {localOwnedCount > 0 && (
            <span
              className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center text-[10px] font-extrabold shadow ${
                activeDrawer === 'properties'
                  ? 'bg-amber-400 text-amber-950'
                  : 'bg-sky-500 text-white'
              }`}
            >
              {localOwnedCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveDrawer(activeDrawer === 'trade' ? 'none' : 'trade')}
          aria-label="Trade"
          className={`chubby-btn w-12 h-12 sm:w-14 sm:h-13 rounded-2xl flex flex-col items-center justify-center gap-0.5 font-display font-bold text-[10px] cursor-pointer ${
            activeDrawer === 'trade'
              ? 'bg-sky-500 text-white'
              : 'bg-white text-slate-800 border border-slate-200 hover:bg-sky-50'
          }`}
        >
          <SwapIcon />
          <span>Trade</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveDrawer(activeDrawer === 'log' ? 'none' : 'log')}
          aria-label="Riwayat Log"
          className={`chubby-btn w-12 h-12 sm:w-14 sm:h-13 rounded-2xl flex flex-col items-center justify-center gap-0.5 font-display font-bold text-[10px] cursor-pointer ${
            activeDrawer === 'log'
              ? 'bg-sky-500 text-white'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-sky-50'
          }`}
        >
          <HistoryIcon />
          <span>Log</span>
        </button>
      </div>

      {/* Player Inspector Popover (tap any player chip in top strip) */}
      {inspectedPlayer && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-900/35 p-3"
          onClick={() => setInspectedPlayerId(null)}
        >
          <div
            className="chubby-card rounded-3xl max-w-md w-full max-h-[88dvh] overflow-y-auto p-4 flex flex-col gap-3 text-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white font-display font-bold text-sm border-2 border-white shadow"
                  style={{ backgroundColor: inspectedPlayer.color }}
                >
                  {inspectedPlayer.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-display text-base font-bold text-slate-900 truncate">
                      {inspectedPlayer.name}
                    </h3>
                    {inspectedPlayer.isBot && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-200 text-[10px] font-extrabold">
                        BOT
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-slate-500 truncate">
                    {getPawnMeta(inspectedPlayer.pawn).name} • Di {getTile(inspectedPlayer.position).name}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedPlayerId(null)}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-slate-200 text-slate-700 text-xs font-extrabold cursor-pointer shrink-0"
              >
                Tutup
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2 rounded-2xl bg-white border border-amber-200">
                <div className="text-[10px] font-extrabold uppercase text-slate-400">Kas</div>
                <div className="font-display font-bold text-sm text-emerald-700">
                  {formatRupiah(inspectedPlayer.cash)}
                </div>
              </div>
              <div className="p-2 rounded-2xl bg-white border border-amber-200">
                <div className="text-[10px] font-extrabold uppercase text-slate-400">Net Worth</div>
                <div className="font-display font-bold text-sm text-sky-700">
                  {formatRupiah(calculateNetWorth(gameState, inspectedPlayer.id))}
                </div>
              </div>
              <div className="p-2 rounded-2xl bg-white border border-amber-200">
                <div className="text-[10px] font-extrabold uppercase text-slate-400">Bebas Sel</div>
                <div className="font-display font-bold text-sm text-amber-700">
                  {inspectedPlayer.jailFreeCards} kartu
                </div>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-extrabold uppercase text-slate-500 mb-1.5">
                Properti Dimiliki ({getPlayerProperties(gameState, inspectedPlayer.id).length})
              </div>
              {getPlayerProperties(gameState, inspectedPlayer.id).length === 0 ? (
                <div className="text-xs font-bold text-slate-400 py-3 text-center bg-white/70 rounded-xl border border-slate-200">
                  Belum memiliki properti.
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {getPlayerProperties(gameState, inspectedPlayer.id).map((tileIdx) => {
                    const tile = getTile(tileIdx);
                    const prop = gameState.properties[tileIdx];
                    return (
                      <button
                        key={tileIdx}
                        type="button"
                        onClick={() => {
                          setInspectedPlayerId(null);
                          setInspectedTile(tileIdx);
                        }}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 hover:border-sky-400 cursor-pointer"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: tile.group ? GROUP_COLORS[tile.group] : '#475569',
                          }}
                        />
                        <span>{tile.shortName}</span>
                        {prop.mortgaged ? (
                          <span className="text-[10px] font-extrabold text-slate-400">(Gadai)</span>
                        ) : prop.houses === 5 ? (
                          <span className="text-[10px] font-extrabold text-rose-600">Hotel</span>
                        ) : prop.houses > 0 ? (
                          <span className="text-[10px] font-extrabold text-emerald-700">
                            {prop.houses}R
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Unified Settings & Log Popover Modal */}
      {isSettingsOrLog && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-900/35 p-3"
          onClick={() => setActiveDrawer('none')}
        >
          <div
            className="chubby-card rounded-3xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-3.5 sm:p-4 flex flex-col gap-3 text-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveDrawer('settings')}
                  className={`min-h-[34px] px-3 py-1.5 rounded-xl font-display font-bold text-xs cursor-pointer ${
                    activeDrawer === 'settings'
                      ? 'bg-sky-500 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Pengaturan
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDrawer('log')}
                  className={`min-h-[34px] px-3 py-1.5 rounded-xl font-display font-bold text-xs cursor-pointer ${
                    activeDrawer === 'log'
                      ? 'bg-sky-500 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Riwayat Log
                </button>
              </div>
              <button
                type="button"
                onClick={() => setActiveDrawer('none')}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-slate-200 text-slate-700 text-xs font-extrabold cursor-pointer"
              >
                Tutup
              </button>
            </div>

            {activeDrawer === 'settings' ? (
              <div className="space-y-2.5">
                {roomCode && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold">
                    <div>
                      <span className="text-slate-500 mr-1.5">Room</span>
                      <span className="font-display tracking-widest text-amber-900">#{roomCode}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleShareLink}
                      className="chubby-btn px-2.5 py-1 rounded-lg bg-sky-500 text-white font-display text-[11px] font-bold cursor-pointer"
                    >
                      {shareFeedback ?? 'Bagikan Link'}
                    </button>
                  </div>
                )}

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
                        className={`chubby-btn min-h-[36px] py-2 px-2 rounded-xl font-display font-bold text-xs border-b-4 cursor-pointer ${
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
                    className="chubby-btn min-h-[38px] py-2 px-3 rounded-xl bg-white text-slate-800 font-display font-bold text-xs border-2 border-slate-200 border-b-4 cursor-pointer"
                  >
                    {soundMuted ? 'Suara: Bisu' : 'Suara: Aktif'}
                  </button>
                  <button
                    type="button"
                    onClick={toggleLowQuality}
                    className="chubby-btn min-h-[38px] py-2 px-3 rounded-xl bg-white text-slate-800 font-display font-bold text-xs border-2 border-slate-200 border-b-4 cursor-pointer"
                  >
                    {lowQuality ? 'Grafis: Hemat' : 'Grafis: HD'}
                  </button>
                </div>

                {(canFullscreen || isIosFsFallback) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (canFullscreen) void toggleFullscreen(true);
                      else {
                        setActiveDrawer('none');
                        setShowSafariFsGuide(true);
                      }
                    }}
                    className="chubby-btn w-full min-h-[38px] py-2 px-3 rounded-xl bg-sky-500 text-white font-display font-bold text-xs border-b-4 border-sky-700 cursor-pointer"
                  >
                    {fsActive
                      ? 'Keluar Layar Penuh'
                      : canFullscreen
                      ? 'Masuk Layar Penuh (Fullscreen)'
                      : 'Cara Layar Penuh di iPhone Safari'}
                  </button>
                )}

                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-amber-200">
                  <span className="text-[11px] sm:text-xs font-bold text-slate-500">
                    Bank: {gameState.housesRemaining} Rumah • {gameState.hotelsRemaining} Hotel
                  </span>
                  <button
                    type="button"
                    onClick={leaveToLobby}
                    className="chubby-btn min-h-[36px] py-2 px-4 rounded-xl bg-rose-500 text-white font-display font-bold text-xs border-b-4 border-rose-700 cursor-pointer"
                  >
                    Keluar Room
                  </button>
                </div>
              </div>
            ) : (
              <div className="max-h-[55dvh] overflow-y-auto space-y-1 pr-1 text-xs font-bold text-slate-700">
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
      {showSafariFsGuide && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-3"
          onClick={() => setShowSafariFsGuide(false)}
        >
          <div
            className="chubby-card rounded-3xl max-w-sm w-full p-4 space-y-2.5 text-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="font-display text-base font-bold text-slate-900">
              Layar Penuh di iPhone Safari
            </div>
            <p className="text-xs font-semibold text-slate-600 leading-relaxed">
              Safari di iPhone membatasi tombol Fullscreen langsung di web. Untuk bermain layar penuh tanpa tab Safari:
            </p>
            <ol className="text-xs font-bold text-slate-800 space-y-1.5 list-decimal pl-4">
              <li>Tap ikon <strong>Share</strong> (kotak panah ke atas) di bilah bawah Safari.</li>
              <li>Pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.</li>
              <li>Buka Monopoly Party dari ikon di layar utama iPhone kamu.</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowSafariFsGuide(false)}
              className="chubby-btn w-full py-2.5 rounded-xl bg-sky-500 text-white font-display font-bold text-xs border-b-4 border-sky-700 cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
