import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { GO_SALARY, PLAYER_COLORS, STARTING_CASH, formatRupiah } from '@shared/data/boardIndonesia';
import type { LobbySeatConfig, PawnId } from '@shared/types/game';
import { PAWN_ASSETS, getPawnMeta } from '../assets/manifest';
import { useGameStore } from '../store/gameStore';
import {
  DEFAULT_ROSTER,
  type LobbyTabMode,
  loadLobbyPrefs,
  saveLobbyPrefs,
} from '../store/lobbyPrefs';
import {
  apiUrl,
  loadSavedPlayerName,
  loadSavedPlayerPawn,
  savePlayerName,
  savePlayerPawn,
} from '../store/netClient';
import { tryMobileAutoFullscreen } from '../utils/fullscreen';
import { shareRoomLink } from '../utils/roomUrl';
import { CharacterAvatar, FestivalLights } from './PasarMalamArt';
import { RulesModal } from './RulesModal';

const LobbyStage3D = lazy(() =>
  import('../scene/LobbyStage3D').then((m) => ({ default: m.LobbyStage3D }))
);

type TabMode = LobbyTabMode;

type InviteStatus =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'ready'; playerCount: number }
  | { state: 'full' }
  | { state: 'started' }
  | { state: 'not_found' };

const MODE_NOTES: Record<TabMode, string> = {
  solo: 'Kamu melawan bot. Bot mengambil keputusan beli dan tukar sendiri.',
  pass_and_play: 'Satu HP bergantian dioper ke pemain yang sedang giliran.',
  online: 'Buat ruang privat lalu bagikan tautan atau kode ruang ke teman.',
};

export function LobbyScreen() {
  const {
    mode,
    gameState,
    roomCode,
    inviteRoomCode,
    localPlayerId,
    hostPlayerId,
    netStatus,
    soundMuted,
    errorBanner,
    clearError,
    clearInviteRoomCode,
    toggleSoundMuted,
    startLocalGame,
    createOnlineRoom,
    joinOnlineRoom,
    addOnlineBot,
    removeOnlineSeat,
    updateOnlineSettings,
    updateOnlinePawn,
    dispatchIntent,
    leaveToLobby,
  } = useGameStore();

  const [initialPrefs] = useState(() => loadLobbyPrefs());
  const [tab, setTab] = useState<TabMode>(() =>
    inviteRoomCode ? 'online' : initialPrefs.mode
  );
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(() => initialPrefs.playerCount);
  const [activePlayerIdx, setActivePlayerIdx] = useState(0);
  const [roster, setRoster] = useState<LobbySeatConfig[]>(() => initialPrefs.roster);
  const [fastMode, setFastMode] = useState(() => initialPrefs.fastMode);
  const [rulesOpen, setRulesOpen] = useState(false);

  const [onlineName, setOnlineName] = useState<string>(() => loadSavedPlayerName());
  const [onlinePawn, setOnlinePawn] = useState<PawnId>(() => loadSavedPlayerPawn() as PawnId);
  const [joinCode, setJoinCode] = useState(() => inviteRoomCode ?? '');
  const [busy, setBusy] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [inviteStatus, setInviteStatus] = useState<InviteStatus>({ state: 'idle' });

  useEffect(() => {
    saveLobbyPrefs({ mode: tab, playerCount, fastMode, roster });
  }, [tab, playerCount, fastMode, roster]);

  const inOnlineLobby = mode === 'online' && Boolean(roomCode) && gameState.phase === 'LOBBY';
  const isOnlineHost = Boolean(localPlayerId && localPlayerId === hostPlayerId);

  useEffect(() => {
    if (!inviteRoomCode || (mode === 'online' && roomCode)) {
      setInviteStatus({ state: 'idle' });
      return;
    }
    setTab('online');
    setJoinCode(inviteRoomCode);
    setInviteStatus({ state: 'checking' });

    let cancelled = false;
    fetch(apiUrl(`/api/rooms/${inviteRoomCode}`))
      .then(async (res) => {
        if (cancelled) return;
        if (!res.ok) {
          setInviteStatus({ state: 'not_found' });
          return;
        }
        const data = (await res.json()) as { phase?: string; playerCount?: number };
        if (cancelled) return;
        if (data.phase && data.phase !== 'LOBBY') {
          setInviteStatus({ state: 'started' });
        } else if ((data.playerCount ?? 0) >= 4) {
          setInviteStatus({ state: 'full' });
        } else {
          setInviteStatus({ state: 'ready', playerCount: data.playerCount ?? 1 });
        }
      })
      .catch(() => {
        if (!cancelled) setInviteStatus({ state: 'not_found' });
      });

    return () => {
      cancelled = true;
    };
  }, [inviteRoomCode, mode, roomCode]);

  const activeSeats = useMemo(
    () =>
      roster.slice(0, playerCount).map((seat, idx) => ({
        ...seat,
        color: PLAYER_COLORS[idx],
        isBot: tab === 'solo' ? idx > 0 : false,
      })),
    [roster, playerCount, tab]
  );

  const safeActiveIdx = Math.min(activePlayerIdx, activeSeats.length - 1);
  const activeSeat = activeSeats[safeActiveIdx] ?? activeSeats[0];

  // Derive 3D stage state for local modes vs online mode
  const stageInfo = useMemo(() => {
    if (inOnlineLobby) {
      const me = gameState.players.find((p) => p.id === localPlayerId) ?? gameState.players[0];
      const takenColors: Partial<Record<PawnId, string>> = {};
      for (const p of gameState.players) {
        takenColors[p.pawn] = p.color;
      }
      return {
        selectedPawn: me?.pawn ?? onlinePawn,
        activeColor: me?.color ?? PLAYER_COLORS[0],
        takenColors,
        captionName: me?.name ?? onlineName,
      };
    }
    if (tab === 'online') {
      return {
        selectedPawn: onlinePawn,
        activeColor: PLAYER_COLORS[0],
        takenColors: { [onlinePawn]: PLAYER_COLORS[0] } as Partial<Record<PawnId, string>>,
        captionName: onlineName.trim() || 'Kamu',
      };
    }
    const takenColors: Partial<Record<PawnId, string>> = {};
    for (const s of activeSeats) {
      takenColors[s.pawn] = s.color;
    }
    return {
      selectedPawn: activeSeat.pawn,
      activeColor: activeSeat.color,
      takenColors,
      captionName: activeSeat.name.trim() || `Pemain ${safeActiveIdx + 1}`,
    };
  }, [inOnlineLobby, gameState.players, localPlayerId, onlinePawn, onlineName, tab, activeSeats, activeSeat, safeActiveIdx]);

  const takenByLocal = useMemo(() => {
    const map: Partial<Record<PawnId, { idx: number; name: string; color: string }>> = {};
    activeSeats.forEach((s, idx) => {
      map[s.pawn] = { idx, name: s.name.trim() || `Pemain ${idx + 1}`, color: s.color };
    });
    return map;
  }, [activeSeats]);

  const handleTabChange = (nextTab: TabMode) => {
    setTab(nextTab);
    clearError();
  };

  const handleCountChange = (count: 2 | 3 | 4) => {
    setPlayerCount(count);
    if (activePlayerIdx >= count) {
      setActivePlayerIdx(count - 1);
    }
  };

  const handleSeatNameChange = (idx: number, value: string) => {
    setRoster((prev) => prev.map((s, i) => (i === idx ? { ...s, name: value } : s)));
  };

  const handlePickLocalPawn = (pawn: PawnId) => {
    const taken = takenByLocal[pawn];
    if (taken && taken.idx !== safeActiveIdx) return;
    setRoster((prev) => prev.map((s, i) => (i === safeActiveIdx ? { ...s, pawn } : s)));
  };

  const handleStageSelectPawn = (pawn: PawnId) => {
    if (inOnlineLobby) {
      const takenByOther = gameState.players.some((p) => p.pawn === pawn && p.id !== localPlayerId);
      if (!takenByOther) {
        updateOnlinePawn(pawn);
        savePlayerPawn(pawn);
      }
      return;
    }
    if (tab === 'online') {
      setOnlinePawn(pawn);
      savePlayerPawn(pawn);
      return;
    }
    handlePickLocalPawn(pawn);
  };

  const handleStartLocal = () => {
    if (tab === 'online') return;
    const sanitized = activeSeats.map((s, idx) => ({
      ...s,
      name: s.name.trim() || DEFAULT_ROSTER[idx].name,
    }));
    void tryMobileAutoFullscreen();
    startLocalGame(tab, sanitized, {
      fastMode,
      maxRounds: fastMode ? 12 : 25,
      turnTimerSec: 0,
    });
  };

  const handleCreateRoom = async () => {
    setBusy(true);
    clearError();
    const finalName = onlineName.trim() || 'Pemain 1';
    savePlayerName(finalName);
    savePlayerPawn(onlinePawn);
    await createOnlineRoom(finalName, onlinePawn, fastMode);
    setBusy(false);
  };

  const handleJoinRoom = async () => {
    const code = joinCode.trim().toUpperCase();
    if (!code) return;
    setBusy(true);
    clearError();
    const finalName = onlineName.trim() || 'Pemain 2';
    savePlayerName(finalName);
    savePlayerPawn(onlinePawn);
    await joinOnlineRoom(code, finalName, onlinePawn);
    setBusy(false);
  };

  const handleShareInvite = async () => {
    if (!roomCode) return;
    const result = await shareRoomLink(roomCode);
    setShareFeedback(result === 'shared' ? 'Tautan dibagikan' : 'Tautan disalin');
    window.setTimeout(() => setShareFeedback(null), 2400);
  };

  const selectedMeta = getPawnMeta(stageInfo.selectedPawn);

  return (
    <div className="relative min-h-[100dvh] w-full pb-12">
      <div className="relative max-w-[1280px] mx-auto px-4 sm:px-5">
        <FestivalLights />

        {/* Compact Single-Line Top Bar */}
        <header className="flex items-center justify-between gap-4 py-1.5">
          <div className="font-display font-extrabold text-[1.25rem] leading-none text-[color:var(--cream)]">
            Monopoly <span className="text-[color:var(--kunyit)]">Party!</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 text-[length:var(--text-sm)] text-[color:var(--muted)]">
            <span className="hidden sm:inline tabular-nums">
              Modal {formatRupiah(STARTING_CASH)} · Lewat MULAI +{formatRupiah(GO_SALARY)}
            </span>
            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              className="pm-chip pm-transition min-h-[44px] px-3.5 py-1.5 font-bold text-[length:var(--text-sm)] text-[color:var(--kunyit)] hover:border-[var(--kunyit)] cursor-pointer"
            >
              Aturan
            </button>
            <button
              type="button"
              onClick={toggleSoundMuted}
              aria-pressed={!soundMuted}
              className="pm-chip pm-transition min-h-[44px] px-3.5 py-1.5 font-bold text-[length:var(--text-sm)] text-[color:var(--cream)] hover:border-[var(--kunyit)] cursor-pointer"
            >
              {soundMuted ? 'Suara mati' : 'Suara aktif'}
            </button>
          </div>
        </header>

        {/* Centered Monumental Title */}
        <div className="text-center pt-2 pb-1">
          <h1
            className="font-display font-extrabold leading-[0.95] tracking-[-0.02em] text-[color:var(--cream)]"
            style={{
              fontSize: 'clamp(2.5rem, 6.8vw, 5rem)',
              textShadow: '0 4px 0 rgba(0, 0, 0, 0.28)',
            }}
          >
            MONOPOLY <span className="text-[color:var(--kunyit)]">PARTY!</span>
          </h1>
          <span className="inline-block mt-2 font-display font-bold text-[length:var(--text-heading)] text-[#ffd9a8] tracking-[0.14em] uppercase">
            Edisi Nusantara
          </span>
          <p className="mt-1.5 text-[color:var(--muted)] text-[length:var(--text-body)]">
            Pasar malam di atas papan. Pilih karaktermu, rebut kotanya.
          </p>
        </div>

        {/* Main 2-Column Lobby Grid */}
        <main className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] gap-6 lg:gap-7 mt-6 items-start">
          {/* Left: Live Interactive 3D Pasar Malam Stage */}
          <section aria-label="Panggung karakter 3D">
            <Suspense
              fallback={
                <div
                  className="pm-stage h-[min(540px,58dvh)] min-h-[340px] sm:min-h-[390px] flex flex-col items-center justify-center gap-3.5 px-6 text-center"
                  role="status"
                  aria-live="polite"
                >
                  <div className="flex items-center gap-3">
                    {['#f2b705', '#f07d2b', '#e56aa0', '#7fd1c0', '#f6e27a'].map((col, idx) => (
                      <span
                        key={col}
                        className="w-3.5 h-3.5 rounded-full animate-pulse"
                        style={{
                          backgroundColor: col,
                          boxShadow: `0 0 12px ${col}`,
                          animationDelay: `${idx * 140}ms`,
                        }}
                      />
                    ))}
                  </div>
                  <div className="font-display font-bold text-[1.2rem] text-[color:var(--cream)]">
                    Menyiapkan panggung...
                  </div>
                  <p className="text-[length:var(--text-sm)] text-[color:var(--muted)]">
                    Menyalakan lampu pasar malam dan menata 6 karakter Nusantara
                  </p>
                </div>
              }
            >
              <LobbyStage3D
                selectedPawn={stageInfo.selectedPawn}
                activeColor={stageInfo.activeColor}
                takenColors={stageInfo.takenColors}
                onSelectPawn={handleStageSelectPawn}
              />
            </Suspense>
            <p className="text-center text-[color:var(--muted)] text-[length:var(--text-sm)] mt-3">
              <b className="text-[color:var(--cream)]">{stageInfo.captionName}</b> berangkat sebagai{' '}
              <b className="text-[color:var(--cream)]">{selectedMeta.name}</b>. {selectedMeta.tagline}
            </p>
          </section>

          {/* Right: Dark Navy Setup Panel */}
          <section className="pm-panel p-5 sm:p-6">
            {errorBanner && (
              <div className="mb-4 px-4 py-3 rounded-2xl bg-[#c94c3a]/20 border border-[#c94c3a] text-[#ffe1dc] text-[length:var(--text-sm)] font-semibold flex items-center justify-between gap-3">
                <span>{errorBanner}</span>
                <button
                  type="button"
                  onClick={clearError}
                  className="text-xs font-bold underline shrink-0 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            )}

            {inOnlineLobby ? (
              /* ========== ONLINE WAITING ROOM ========== */
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display font-bold text-[length:var(--text-heading)] text-[color:var(--cream)]">
                      Ruang Online {roomCode}
                    </h2>
                    <p className="text-[color:var(--muted)] text-[length:var(--text-sm)] mt-0.5">
                      {netStatus === 'connected'
                        ? 'Terhubung ke ruang privat. Tunggu teman masuk lalu mulai.'
                        : 'Menyambungkan ke server ruang...'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={leaveToLobby}
                    className="pm-transition min-h-[44px] px-3.5 py-1.5 rounded-xl bg-[var(--brick)]/20 border border-[var(--brick)]/50 text-[#ffd2cb] font-bold text-[length:var(--text-sm)] hover:bg-[var(--brick)]/35 cursor-pointer shrink-0"
                  >
                    Keluar
                  </button>
                </div>

                {/* Invite Share Bar */}
                <div className="pm-surface mt-4 p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[length:var(--text-sm)] text-[color:var(--muted)]">Kode ruang</div>
                    <div className="font-display font-extrabold text-[1.45rem] tracking-[0.14em] text-[color:var(--kunyit)] tabular-nums">
                      {roomCode}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleShareInvite}
                    className="pm-transition min-h-[44px] px-4 py-2 rounded-xl bg-[var(--biru)] hover:bg-[#3579c4] text-white font-bold text-[length:var(--text-sm)] cursor-pointer"
                  >
                    {shareFeedback ?? 'Salin Tautan'}
                  </button>
                </div>

                {/* Online Players List */}
                <div className="flex items-center justify-between gap-2 mt-5">
                  <h2 className="font-display font-bold text-[length:var(--text-heading)] text-[color:var(--cream)]">
                    Pemain ({gameState.players.length}/4)
                  </h2>
                  {isOnlineHost && gameState.players.length < 4 && (
                    <button
                      type="button"
                      onClick={() => addOnlineBot('pintar')}
                      className="pm-transition min-h-[44px] px-3.5 py-1.5 rounded-full bg-[rgba(6,17,36,0.72)] border border-[var(--line)] text-[color:var(--cream)] font-bold text-[length:var(--text-sm)] hover:border-[var(--kunyit)] cursor-pointer"
                    >
                      + Tambah Bot
                    </button>
                  )}
                </div>

                <div className="grid gap-2.5 mt-3">
                  {gameState.players.map((p) => {
                    const isMe = p.id === localPlayerId;
                    const isHostSeat = p.id === hostPlayerId;
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center gap-3 rounded-2xl p-2 pr-3 border-2 ${
                          isMe
                            ? 'border-[var(--kunyit)] bg-[var(--kunyit)]/10'
                            : 'border-transparent bg-[rgba(6,17,36,0.45)]'
                        }`}
                      >
                        <div
                          className="w-13 h-13 shrink-0 rounded-[13px] bg-[var(--cream)] grid place-items-center overflow-hidden p-0.5"
                          style={{ border: `3px solid ${p.color}` }}
                        >
                          <CharacterAvatar pawnId={p.pawn} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-[length:var(--text-body)] text-[color:var(--cream)] truncate">
                            {p.name}
                          </div>
                          <div className="text-[length:var(--text-sm)] text-[color:var(--muted)] flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                              style={{ backgroundColor: p.color }}
                            />
                            <span>
                              {isHostSeat ? 'Host' : p.isBot ? 'Bot' : isMe ? 'Kamu' : 'Tamu'}
                            </span>
                            <span>{getPawnMeta(p.pawn).name}</span>
                          </div>
                        </div>
                        {isOnlineHost && !isMe && (
                          <button
                            type="button"
                            onClick={() => removeOnlineSeat(p.id)}
                            className="min-h-[44px] px-3 rounded-lg bg-[var(--brick)]/20 text-[#ffd2cb] font-bold text-[length:var(--text-sm)] hover:bg-[var(--brick)]/35 cursor-pointer"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Change Own Character in Online Waiting Room */}
                <div className="mt-5">
                  <div className="text-[length:var(--text-sm)] font-bold text-[color:var(--muted)]">
                    Ganti karaktermu
                  </div>
                  <div className="grid grid-cols-3 gap-2.5 mt-2.5">
                    {PAWN_ASSETS.map((pawn) => {
                      const owner = gameState.players.find((p) => p.pawn === pawn.id);
                      const isMine = owner?.id === localPlayerId;
                      const takenByOther = Boolean(owner && !isMine);
                      return (
                        <button
                          key={pawn.id}
                          type="button"
                          disabled={takenByOther}
                          onClick={() => {
                            updateOnlinePawn(pawn.id);
                            savePlayerPawn(pawn.id);
                          }}
                          style={{ ['--pc' as string]: owner?.color ?? PLAYER_COLORS[0] }}
                          className={`pm-transition relative rounded-2xl border-2 px-1.5 pt-7 pb-2 text-center ${
                            isMine
                              ? 'border-[var(--kunyit)] bg-[var(--kunyit)]/12'
                              : 'border-[var(--line)] bg-[rgba(6,17,36,0.45)] hover:border-[var(--kunyit)]/65'
                          } ${takenByOther ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:-translate-y-0.5'}`}
                        >
                          {owner && (
                            <span
                              className="absolute top-2 right-2 rounded-full px-2 py-0.5 text-[11px] font-bold text-white"
                              style={{ backgroundColor: isMine ? owner.color : '#26385a' }}
                            >
                              {isMine ? 'Dipilih' : `Dipakai ${owner.name.slice(0, 8)}`}
                            </span>
                          )}
                          <div className={`w-16 h-16 mx-auto ${takenByOther ? 'grayscale' : ''}`}>
                            <CharacterAvatar pawnId={pawn.id} />
                          </div>
                          <b className="block font-display text-[length:var(--text-body)] leading-tight text-[color:var(--cream)] mt-1">
                            {pawn.name}
                          </b>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Fast Mode Switch (Host) */}
                {isOnlineHost && (
                  <label className="mt-5 flex items-center justify-between gap-3 cursor-pointer">
                    <div>
                      <div className="font-bold text-[length:var(--text-body)] text-[color:var(--cream)]">
                        Mode Cepat (12 ronde)
                      </div>
                      <div className="text-[length:var(--text-sm)] text-[color:var(--muted)]">
                        Cocok untuk sesi singkat bareng teman
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={gameState.settings.fastMode}
                      onChange={(e) =>
                        updateOnlineSettings({
                          ...gameState.settings,
                          fastMode: e.target.checked,
                          maxRounds: e.target.checked ? 12 : 25,
                        })
                      }
                      className="w-5 h-5 accent-[var(--kunyit)] cursor-pointer"
                    />
                  </label>
                )}

                {isOnlineHost ? (
                  <button
                    type="button"
                    disabled={gameState.players.length < 2}
                    onClick={() => {
                      void tryMobileAutoFullscreen();
                      dispatchIntent({ type: 'START_GAME' });
                    }}
                    className="pm-cta-gold w-full mt-5 rounded-2xl py-4 text-[1.35rem] tracking-[0.02em] disabled:opacity-50 cursor-pointer"
                  >
                    MULAI MAIN
                  </button>
                ) : (
                  <p className="mt-5 text-center text-[length:var(--text-sm)] font-bold text-[color:var(--kunyit)]">
                    Menunggu host memulai permainan...
                  </p>
                )}
              </div>
            ) : (
              /* ========== MAIN LOBBY SETUP ========== */
              <div>
                <h2 className="font-display font-bold text-[length:var(--text-heading)] text-[color:var(--cream)]">
                  Main bareng siapa?
                </h2>

                {/* Segmented Mode Control */}
                <div
                  className="flex bg-[rgba(6,17,36,0.72)] border border-[var(--line)] rounded-[14px] p-1 mt-3.5"
                  role="group"
                  aria-label="Mode permainan"
                >
                  {(
                    [
                      ['solo', 'Lawan Bot'],
                      ['pass_and_play', 'Satu HP Gantian'],
                      ['online', 'Online'],
                    ] as const
                  ).map(([id, label]) => {
                    const active = tab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleTabChange(id)}
                        className={`pm-transition flex-1 min-h-[44px] rounded-[10px] px-2 py-2 font-bold text-[length:var(--text-body)] cursor-pointer ${
                          active
                            ? 'bg-[var(--brick)] text-white'
                            : 'bg-transparent text-[color:var(--muted)] hover:text-[color:var(--cream)]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                <p className="text-[color:var(--muted)] text-[length:var(--text-sm)] mt-2.5 min-h-[1.25rem]">
                  {MODE_NOTES[tab]}
                </p>

                {tab !== 'online' ? (
                  <>
                    {/* Player Count Row */}
                    <div className="mt-5">
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <h2 className="font-display font-bold text-[length:var(--text-heading)] text-[color:var(--cream)]">
                          Pemain
                        </h2>
                        <div
                          className="flex shrink-0 bg-[rgba(6,17,36,0.72)] border border-[var(--line)] rounded-full p-1"
                          role="group"
                          aria-label="Jumlah pemain"
                        >
                          {([2, 3, 4] as const).map((cnt) => (
                            <button
                              key={cnt}
                              type="button"
                              aria-pressed={playerCount === cnt}
                              onClick={() => handleCountChange(cnt)}
                              className={`pm-transition min-h-[44px] px-3 sm:px-3.5 rounded-full font-bold text-[length:var(--text-sm)] cursor-pointer ${
                                playerCount === cnt
                                  ? 'bg-[var(--cream)] text-[color:var(--ink)]'
                                  : 'text-[color:var(--muted)] hover:text-[color:var(--cream)]'
                              }`}
                            >
                              {cnt} orang
                            </button>
                          ))}
                        </div>
                      </div>
                      <p className="text-[color:var(--muted)] text-[length:var(--text-sm)] mt-1">
                        Ketuk baris pemain, lalu pilih karakternya di bawah. Nama bisa diubah.
                      </p>
                    </div>

                    {/* Editable Player Rows */}
                    <div className="grid gap-2.5 mt-3.5">
                      {activeSeats.map((seat, idx) => {
                        const isSelected = idx === safeActiveIdx;
                        const roleLabel =
                          tab === 'solo'
                            ? idx === 0
                              ? 'Kamu'
                              : 'Bot'
                            : `Pemain ${idx + 1}`;
                        return (
                          <div
                            key={seat.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => setActivePlayerIdx(idx)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setActivePlayerIdx(idx);
                              }
                            }}
                            className={`pm-transition flex items-center gap-3 w-full text-left rounded-2xl p-2 pr-3 border-2 cursor-pointer ${
                              isSelected
                                ? 'border-[var(--kunyit)] bg-[var(--kunyit)]/10'
                                : 'border-transparent bg-[rgba(6,17,36,0.45)] hover:border-[var(--line)]'
                            }`}
                          >
                            <div
                              className="w-14 h-14 shrink-0 rounded-[14px] bg-[var(--cream)] grid place-items-center overflow-hidden p-0.5"
                              style={{ border: `3px solid ${seat.color}` }}
                            >
                              <CharacterAvatar pawnId={seat.pawn} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <input
                                type="text"
                                value={seat.name}
                                maxLength={16}
                                aria-label={`Nama ${roleLabel}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActivePlayerIdx(idx);
                                }}
                                onChange={(e) => handleSeatNameChange(idx, e.target.value)}
                                className="w-full bg-transparent border-0 border-b-2 border-transparent focus:border-[var(--kunyit)] focus:outline-none text-[color:var(--text)] font-bold text-[length:var(--text-body)] py-0.5"
                              />
                              <div className="text-[color:var(--muted)] text-[length:var(--text-sm)] flex items-center gap-2 flex-wrap">
                                <span
                                  className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                                  style={{ backgroundColor: seat.color }}
                                />
                                <span>{roleLabel}</span>
                                <span>{getPawnMeta(seat.pawn).name}</span>
                              </div>
                            </div>
                            {isSelected && (
                              <span className="text-[color:var(--kunyit)] text-[length:var(--text-sm)] font-bold whitespace-nowrap">
                                Sedang memilih
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Visual 6-Character Picker with Anti-Duplicate */}
                    <div className="mt-5">
                      <h2 className="font-display font-bold text-[length:var(--text-heading)] text-[color:var(--cream)]">
                        Pilih karakter untuk {activeSeat.name.trim() || `Pemain ${safeActiveIdx + 1}`}
                      </h2>
                      <p className="text-[color:var(--muted)] text-[length:var(--text-sm)] mt-0.5">
                        Setiap pemain memakai karakter berbeda agar mudah dikenali di papan.
                      </p>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mt-3">
                        {PAWN_ASSETS.map((pawn) => {
                          const owner = takenByLocal[pawn.id];
                          const isMine = owner?.idx === safeActiveIdx;
                          const takenByOther = Boolean(owner && !isMine);
                          return (
                            <button
                              key={pawn.id}
                              type="button"
                              disabled={takenByOther}
                              onClick={() => handlePickLocalPawn(pawn.id)}
                              className={`pm-transition relative rounded-2xl border-2 px-2 pt-8 pb-2.5 text-center ${
                                isMine
                                  ? 'bg-[var(--kunyit)]/12'
                                  : 'border-[var(--line)] bg-[rgba(6,17,36,0.45)] hover:border-[var(--kunyit)]/65'
                              } ${
                                takenByOther
                                  ? 'opacity-60 cursor-not-allowed'
                                  : 'cursor-pointer hover:-translate-y-0.5'
                              }`}
                              style={isMine ? { borderColor: activeSeat.color } : undefined}
                            >
                              {owner && (
                                <span
                                  className="absolute top-2 right-2 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                                  style={{
                                    backgroundColor: isMine ? activeSeat.color : '#26385a',
                                    color: isMine ? '#ffffff' : '#cdd9ee',
                                  }}
                                >
                                  {isMine ? 'Dipilih' : `Dipakai ${owner.name.slice(0, 8)}`}
                                </span>
                              )}
                              <div className={`w-[70px] h-[70px] mx-auto ${takenByOther ? 'grayscale' : ''}`}>
                                <CharacterAvatar pawnId={pawn.id} />
                              </div>
                              <b className="block font-display text-[length:var(--text-body)] leading-tight text-[color:var(--cream)] mt-1">
                                {pawn.name}
                              </b>
                              <span className="block text-[color:var(--muted)] text-[length:var(--text-sm)] mt-0.5 leading-snug">
                                {pawn.tagline}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Compact Fast Mode Toggle */}
                    <label className="mt-5 flex items-center justify-between gap-3 pt-4 border-t border-[var(--line)] cursor-pointer">
                      <div>
                        <div className="font-bold text-[length:var(--text-body)] text-[color:var(--cream)]">
                          Mode Cepat (12 ronde)
                        </div>
                        <div className="text-[length:var(--text-sm)] text-[color:var(--muted)]">
                          Permainan selesai di ronde 12 jika belum ada yang menang
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={fastMode}
                        onChange={(e) => setFastMode(e.target.checked)}
                        className="w-5 h-5 accent-[var(--kunyit)] cursor-pointer"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={handleStartLocal}
                      className="pm-cta-gold w-full mt-5 rounded-2xl py-4 text-[1.35rem] tracking-[0.02em] cursor-pointer"
                    >
                      MULAI MAIN
                    </button>
                  </>
                ) : (
                  /* ========== ONLINE CREATE / JOIN FORM ========== */
                  <div className="mt-4 space-y-5">
                    {inviteRoomCode && (
                      <div className="pm-surface p-3.5 border-[var(--kunyit)]/50">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-display font-bold text-[color:var(--cream)]">
                            Undangan Ruang {inviteRoomCode}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              clearInviteRoomCode();
                              setJoinCode('');
                            }}
                            className="text-[length:var(--text-sm)] text-[color:var(--muted)] underline cursor-pointer"
                          >
                            Abaikan
                          </button>
                        </div>
                        <p className="text-[length:var(--text-sm)] text-[color:var(--muted)] mt-1">
                          {inviteStatus.state === 'checking' && 'Memeriksa status ruang...'}
                          {inviteStatus.state === 'ready' &&
                            `Ruang tersedia (${inviteStatus.playerCount}/4 pemain). Pilih karaktermu lalu gabung.`}
                          {inviteStatus.state === 'full' && 'Ruang ini sudah penuh (4/4 pemain).'}
                          {inviteStatus.state === 'started' && 'Permainan di ruang ini sudah dimulai.'}
                          {inviteStatus.state === 'not_found' &&
                            'Ruang tidak ditemukan atau sudah berakhir.'}
                        </p>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="online-name"
                        className="block font-display font-bold text-[length:var(--text-heading)] text-[color:var(--cream)]"
                      >
                        Nama pemainmu
                      </label>
                      <input
                        id="online-name"
                        type="text"
                        value={onlineName}
                        maxLength={16}
                        onChange={(e) => {
                          setOnlineName(e.target.value);
                          savePlayerName(e.target.value);
                        }}
                        placeholder="Masukkan nama..."
                        className="mt-2 w-full min-h-[46px] px-4 rounded-xl bg-[rgba(6,17,36,0.65)] border border-[var(--line)] text-[color:var(--cream)] font-bold text-[length:var(--text-body)] focus:border-[var(--kunyit)] focus:outline-none"
                      />
                    </div>

                    <div>
                      <div className="font-display font-bold text-[length:var(--text-heading)] text-[color:var(--cream)]">
                        Pilih karaktermu
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mt-2.5">
                        {PAWN_ASSETS.map((pawn) => {
                          const isMine = onlinePawn === pawn.id;
                          return (
                            <button
                              key={pawn.id}
                              type="button"
                              onClick={() => {
                                setOnlinePawn(pawn.id);
                                savePlayerPawn(pawn.id);
                              }}
                              className={`pm-transition relative rounded-2xl border-2 px-2 pt-7 pb-2.5 text-center cursor-pointer hover:-translate-y-0.5 ${
                                isMine
                                  ? 'border-[var(--kunyit)] bg-[var(--kunyit)]/12'
                                  : 'border-[var(--line)] bg-[rgba(6,17,36,0.45)] hover:border-[var(--kunyit)]/65'
                              }`}
                            >
                              {isMine && (
                                <span className="absolute top-2 right-2 rounded-full px-2.5 py-0.5 text-[11px] font-bold bg-[var(--brick)] text-white">
                                  Dipilih
                                </span>
                              )}
                              <div className="w-[66px] h-[66px] mx-auto">
                                <CharacterAvatar pawnId={pawn.id} />
                              </div>
                              <b className="block font-display text-[length:var(--text-body)] leading-tight text-[color:var(--cream)] mt-1">
                                {pawn.name}
                              </b>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Join Existing Room */}
                    <div className="pm-surface p-3.5">
                      <label
                        htmlFor="join-code"
                        className="block text-[length:var(--text-sm)] font-bold text-[color:var(--muted)]"
                      >
                        Punya kode ruang dari teman?
                      </label>
                      <div className="flex gap-2 mt-2">
                        <input
                          id="join-code"
                          type="text"
                          value={joinCode}
                          maxLength={8}
                          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                          placeholder="Kode ruang"
                          className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[rgba(6,17,36,0.75)] border border-[var(--line)] text-[color:var(--cream)] font-display font-bold tracking-[0.14em] uppercase focus:border-[var(--kunyit)] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={busy || joinCode.trim().length < 3}
                          onClick={() => void handleJoinRoom()}
                          className="pm-transition min-h-[44px] px-4 rounded-xl bg-[var(--biru)] hover:bg-[#3579c4] text-white font-bold text-[length:var(--text-body)] disabled:opacity-45 cursor-pointer"
                        >
                          Gabung
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleCreateRoom()}
                      className="pm-cta-gold w-full rounded-2xl py-4 text-[1.35rem] tracking-[0.02em] disabled:opacity-50 cursor-pointer"
                    >
                      {busy ? 'MEMBUAT RUANG...' : 'BUAT RUANG PRIVAT'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        </main>
      </div>
      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
