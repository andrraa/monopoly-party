import { useEffect, useState } from 'react';
import { PLAYER_COLORS, STARTING_CASH, formatRupiah } from '@shared/data/boardIndonesia';
import type { BotDifficulty, LobbySeatConfig, PawnId } from '@shared/types/game';
import { PAWN_ASSETS } from '../assets/manifest';
import { useGameStore } from '../store/gameStore';
import {
  apiUrl,
  generateRandomPlayerName,
  loadSavedPlayerName,
  loadSavedPlayerPawn,
  savePlayerName,
  savePlayerPawn,
} from '../store/netClient';
import {
  isFullscreen,
  isFullscreenSupported,
  needsIosHomeScreenFullscreen,
  subscribeFullscreenChange,
  toggleFullscreen,
  tryMobileAutoFullscreen,
} from '../utils/fullscreen';
import { shareRoomLink } from '../utils/roomUrl';

type TabMode = 'solo' | 'pass_and_play' | 'online';

type InviteStatus =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'ready'; playerCount: number }
  | { state: 'full' }
  | { state: 'started' }
  | { state: 'not_found' };

export function LobbyScreen() {
  const {
    mode,
    gameState,
    roomCode,
    inviteRoomCode,
    localPlayerId,
    hostPlayerId,
    netStatus,
    errorBanner,
    clearError,
    clearInviteRoomCode,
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

  const [tab, setTab] = useState<TabMode>(() => (inviteRoomCode ? 'online' : mode));
  const [fastMode, setFastMode] = useState(false);
  const [onlineName, setOnlineName] = useState<string>(() => loadSavedPlayerName());
  const [onlinePawn, setOnlinePawn] = useState<PawnId>(() => loadSavedPlayerPawn() as PawnId);
  const [joinCode, setJoinCode] = useState(() => inviteRoomCode ?? '');
  const [busy, setBusy] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [inviteStatus, setInviteStatus] = useState<InviteStatus>({ state: 'idle' });
  const [fsActive, setFsActive] = useState(() => isFullscreen());
  const [showSafariFsGuide, setShowSafariFsGuide] = useState(false);
  const canFullscreen = isFullscreenSupported();
  const isIosFsFallback = needsIosHomeScreenFullscreen();

  const [seats, setSeats] = useState<LobbySeatConfig[]>(() => [
    {
      id: 'p1',
      name: loadSavedPlayerName(),
      pawn: loadSavedPlayerPawn() as PawnId,
      color: PLAYER_COLORS[0],
      isBot: false,
      botDifficulty: 'pintar',
      connected: true,
    },
    { id: 'p2', name: 'Bot Ondel', pawn: 'ondel', color: PLAYER_COLORS[1], isBot: true, botDifficulty: 'pintar', connected: true },
    { id: 'p3', name: 'Bot Bakso', pawn: 'bakso', color: PLAYER_COLORS[2], isBot: true, botDifficulty: 'santai', connected: true },
  ]);

  useEffect(() => subscribeFullscreenChange(setFsActive), []);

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
        const data = (await res.json()) as {
          phase?: string;
          playerCount?: number;
        };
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

  const handleTabChange = (nextTab: TabMode) => {
    setTab(nextTab);
    clearError();
    if (nextTab === 'solo') {
      setSeats((prev) =>
        prev.map((s, idx) =>
          idx === 0
            ? { ...s, isBot: false, name: s.name.startsWith('Bot') ? onlineName : s.name }
            : { ...s, isBot: true, name: s.name.startsWith('Pemain') ? `Bot ${idx + 1}` : s.name }
        )
      );
    } else if (nextTab === 'pass_and_play') {
      setSeats((prev) =>
        prev.map((s, idx) => ({
          ...s,
          isBot: false,
          name: s.name.startsWith('Bot') ? `Pemain ${idx + 1}` : s.name,
        }))
      );
    }
  };

  const handleOnlineNameChange = (value: string) => {
    setOnlineName(value);
    savePlayerName(value);
  };

  const handleRandomizeName = () => {
    const next = generateRandomPlayerName();
    setOnlineName(next);
    savePlayerName(next);
  };

  const handleOnlinePawnChange = (pawn: PawnId) => {
    setOnlinePawn(pawn);
    savePlayerPawn(pawn);
  };

  const addLocalSeat = () => {
    if (seats.length >= 4) return;
    const idx = seats.length;
    const usedPawns = new Set(seats.map((s) => s.pawn));
    const freePawn = PAWN_ASSETS.find((p) => !usedPawns.has(p.id))?.id ?? PAWN_ASSETS[idx].id;
    const isBot = tab === 'solo';
    setSeats([
      ...seats,
      {
        id: `p${idx + 1}`,
        name: isBot ? `Bot ${idx + 1}` : `Pemain ${idx + 1}`,
        pawn: freePawn,
        color: PLAYER_COLORS[idx],
        isBot,
        botDifficulty: 'pintar',
        connected: true,
      },
    ]);
  };

  const removeLocalSeat = (id: string) => {
    if (seats.length <= 2) return;
    setSeats(seats.filter((s) => s.id !== id));
  };

  const updateSeat = (id: string, patch: Partial<LobbySeatConfig>) => {
    setSeats((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const handleStartLocal = () => {
    tryMobileAutoFullscreen();
    if (seats[0]?.name.trim()) {
      savePlayerName(seats[0].name);
      savePlayerPawn(seats[0].pawn);
    }
    startLocalGame(tab === 'pass_and_play' ? 'pass_and_play' : 'solo', seats, {
      fastMode,
      maxRounds: 25,
      turnTimerSec: fastMode ? 30 : 0,
    });
  };

  const handleCreateRoom = async () => {
    tryMobileAutoFullscreen();
    const safeName = onlineName.trim() || generateRandomPlayerName();
    setOnlineName(safeName);
    setBusy(true);
    await createOnlineRoom(safeName, onlinePawn, fastMode);
    setBusy(false);
  };

  const handleJoinRoom = async () => {
    if (!joinCode.trim()) return;
    tryMobileAutoFullscreen();
    const safeName = onlineName.trim() || generateRandomPlayerName();
    setOnlineName(safeName);
    setBusy(true);
    await joinOnlineRoom(joinCode, safeName, onlinePawn);
    setBusy(false);
  };

  const showShareFeedback = (text: string) => {
    setShareFeedback(text);
    window.setTimeout(() => setShareFeedback(null), 2000);
  };

  const handleShareRoomLink = async () => {
    if (!roomCode) return;
    const result = await shareRoomLink(roomCode);
    if (result === 'shared') showShareFeedback('Link dibagikan');
    else if (result === 'copied') showShareFeedback('Link tersalin');
  };

  const handleCopyRoomCode = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(roomCode);
      showShareFeedback('Kode tersalin');
    } catch {
      // clipboard unavailable
    }
  };

  const isInOnlineLobby = mode === 'online' && Boolean(roomCode);
  const isHost = Boolean(localPlayerId) && localPlayerId === hostPlayerId;
  const isInviteFlow = Boolean(inviteRoomCode) && !isInOnlineLobby;
  const inviteJoinDisabled =
    busy ||
    inviteStatus.state === 'checking' ||
    inviteStatus.state === 'not_found' ||
    inviteStatus.state === 'started' ||
    inviteStatus.state === 'full';

  return (
    <div className="relative w-full h-[100dvh] bg-gradient-to-br from-sky-400 via-cyan-300 to-amber-200 flex items-center justify-center safe-hud overflow-hidden">
      {/* Decorative clouds */}
      <div className="pointer-events-none absolute -top-10 -left-10 w-56 h-56 rounded-full bg-white/30 blur-xl" />
      <div className="pointer-events-none absolute -bottom-12 -right-10 w-64 h-64 rounded-full bg-amber-300/35 blur-xl" />

      <div className="chubby-card rounded-2xl sm:rounded-3xl w-full max-w-4xl h-full max-h-full sm:max-h-[450px] p-2.5 sm:p-4 grid grid-cols-12 gap-2 sm:gap-3 text-slate-800 overflow-hidden">
        {/* Left Column: Branding + Mode + Rules */}
        <div className="col-span-5 min-h-0 flex flex-col justify-between bg-amber-50/85 rounded-2xl p-2.5 sm:p-3 border-2 border-amber-200 overflow-y-auto">
          <div>
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1 flex-wrap">
                <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white font-display text-[10px] sm:text-xs font-bold shadow">
                  3D CHUBBY
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white font-display text-[10px] sm:text-xs font-bold shadow">
                  NUSANTARA
                </span>
              </div>
              {(canFullscreen || isIosFsFallback) && (
                <button
                  type="button"
                  onClick={() => {
                    if (canFullscreen) void toggleFullscreen(true);
                    else setShowSafariFsGuide(true);
                  }}
                  title={fsActive ? 'Keluar Layar Penuh' : 'Layar Penuh'}
                  className="chubby-btn px-2 py-1 rounded-lg bg-white text-slate-700 border border-amber-300 text-[11px] font-extrabold cursor-pointer shrink-0"
                >
                  {fsActive ? 'Normal' : 'Fullscreen'}
                </button>
              )}
            </div>

            <h1 className="font-display text-xl sm:text-3xl font-bold text-slate-900 mt-1 leading-tight">
              Monopoly Party!
            </h1>
            <p className="text-[11px] sm:text-xs font-bold text-slate-600 mt-0.5">
              Aturan Let&apos;s Get Rich • 2–4 Pemain
            </p>

            {/* Mode Tabs */}
            {!isInOnlineLobby && (
              <div className="grid grid-cols-3 gap-1 sm:gap-1.5 mt-2 sm:mt-3">
                {(
                  [
                    ['solo', 'vs Bot'],
                    ['pass_and_play', 'Pass & Play'],
                    ['online', 'Online'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleTabChange(key)}
                    className={`chubby-btn min-h-[34px] py-1.5 sm:py-2 px-1 rounded-xl font-display text-[11px] sm:text-xs font-bold border-b-4 cursor-pointer ${
                      tab === key
                        ? 'bg-sky-500 text-white border-sky-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-sky-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {/* Fast Mode Toggle */}
            <label className="mt-2 sm:mt-3 flex items-center justify-between gap-2 bg-white rounded-xl p-2 sm:p-2.5 border-2 border-amber-200 cursor-pointer">
              <div className="min-w-0">
                <div className="font-display text-[11px] sm:text-xs font-bold text-slate-800">
                  Fast Mode (25 Ronde)
                </div>
                <div className="text-[10px] sm:text-[11px] font-semibold text-slate-500 leading-tight">
                  +2 properti acak di awal
                </div>
              </div>
              <input
                type="checkbox"
                checked={isInOnlineLobby ? gameState.settings.fastMode : fastMode}
                disabled={isInOnlineLobby && !isHost}
                onChange={(e) => {
                  const checked = e.target.checked;
                  if (isInOnlineLobby) {
                    updateOnlineSettings({
                      fastMode: checked,
                      maxRounds: 25,
                      turnTimerSec: checked ? 30 : 0,
                    });
                  } else {
                    setFastMode(checked);
                  }
                }}
                className="w-5 h-5 shrink-0 accent-emerald-500 cursor-pointer"
              />
            </label>
          </div>

          {errorBanner && (
            <div className="mt-2 px-2.5 py-1.5 rounded-xl bg-rose-100 border border-rose-300 text-rose-800 text-[11px] sm:text-xs font-bold">
              {errorBanner}
            </div>
          )}

          <div className="text-[10px] sm:text-[11px] font-bold text-slate-500 flex items-center justify-between pt-1.5 gap-1">
            <span>Modal: {formatRupiah(STARTING_CASH)}</span>
            <span>Ambil Alih &amp; Landmark</span>
          </div>
        </div>

        {/* Right Column: Seats or Online Join/Lobby */}
        <div className="col-span-7 min-h-0 flex flex-col justify-between bg-white/88 rounded-2xl p-2.5 sm:p-3 border-2 border-amber-200 overflow-hidden">
          {tab === 'online' && !isInOnlineLobby ? (
            <div className="flex flex-col justify-between h-full min-h-0 gap-2">
              <div className="space-y-2 overflow-y-auto pr-0.5 min-h-0">
                <div className="font-display text-sm sm:text-base font-bold text-slate-800">
                  Main Online via Room Code
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] sm:text-[11px] font-extrabold text-slate-500 uppercase">
                      Nama Pemain
                    </label>
                    <div className="flex items-center gap-1 mt-0.5">
                      <input
                        value={onlineName}
                        maxLength={16}
                        onChange={(e) => handleOnlineNameChange(e.target.value)}
                        className="w-full min-w-0 px-2.5 py-1.5 min-h-[36px] rounded-xl border-2 border-slate-200 font-bold text-xs sm:text-sm focus:border-sky-400 outline-none bg-white"
                        placeholder="Nama kamu"
                      />
                      <button
                        type="button"
                        onClick={handleRandomizeName}
                        title="Acak nama"
                        aria-label="Acak nama"
                        className="chubby-btn shrink-0 min-w-[36px] min-h-[36px] rounded-xl bg-amber-100 border-2 border-amber-300 text-sm cursor-pointer"
                      >
                        🎲
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] sm:text-[11px] font-extrabold text-slate-500 uppercase">
                      Pion Chubby
                    </label>
                    <select
                      value={onlinePawn}
                      onChange={(e) => handleOnlinePawnChange(e.target.value as PawnId)}
                      className="w-full mt-0.5 px-2 py-1.5 min-h-[36px] rounded-xl border-2 border-slate-200 font-bold text-xs sm:text-sm bg-white"
                    >
                      {PAWN_ASSETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {isInviteFlow ? (
                  <div className="p-2.5 sm:p-3 rounded-2xl bg-emerald-50 border-2 border-emerald-300 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                          Undangan Room
                        </div>
                        <div className="font-display text-base sm:text-lg font-bold tracking-widest text-slate-900">
                          #{inviteRoomCode}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          clearInviteRoomCode();
                          setJoinCode('');
                        }}
                        className="px-2.5 py-1 min-h-[30px] rounded-lg bg-white border border-slate-200 text-slate-600 text-[11px] font-bold cursor-pointer"
                      >
                        Room Lain
                      </button>
                    </div>

                    <div
                      className={`text-xs font-bold px-2.5 py-1.5 rounded-xl ${
                        inviteStatus.state === 'ready'
                          ? 'bg-emerald-100 text-emerald-800'
                          : inviteStatus.state === 'checking'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {inviteStatus.state === 'checking' && 'Memeriksa status room...'}
                      {inviteStatus.state === 'ready' &&
                        `${inviteStatus.playerCount}/4 pemain menunggu di lobby. Siap bergabung!`}
                      {inviteStatus.state === 'full' && 'Room ini sudah penuh (4/4 pemain).'}
                      {inviteStatus.state === 'started' && 'Permainan di room ini sudah dimulai.'}
                      {inviteStatus.state === 'not_found' &&
                        'Room tidak ditemukan atau sudah berakhir.'}
                    </div>

                    <button
                      type="button"
                      disabled={inviteJoinDisabled}
                      onClick={handleJoinRoom}
                      className="chubby-btn w-full min-h-[42px] py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-bold text-sm sm:text-base border-b-4 border-emerald-700 cursor-pointer disabled:opacity-45"
                    >
                      {busy ? 'Bergabung...' : `Gabung ke Room #${inviteRoomCode}`}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="p-2 sm:p-2.5 rounded-2xl bg-sky-50 border-2 border-sky-200 flex flex-col justify-between gap-2">
                      <div className="text-[11px] sm:text-xs font-bold text-sky-900 leading-snug">
                        Buat room baru &amp; bagikan link ke temanmu
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleCreateRoom}
                        className="chubby-btn min-h-[38px] py-2 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-display font-bold text-xs sm:text-sm border-b-4 border-sky-700 cursor-pointer disabled:opacity-50"
                      >
                        {busy ? 'Membuat...' : 'Buat Room'}
                      </button>
                    </div>

                    <div className="p-2 sm:p-2.5 rounded-2xl bg-emerald-50 border-2 border-emerald-200 flex flex-col justify-between gap-2">
                      <input
                        value={joinCode}
                        maxLength={6}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        placeholder="KODE ROOM"
                        className="w-full px-2 py-1.5 min-h-[36px] rounded-xl border-2 border-emerald-300 font-display font-bold text-center tracking-widest uppercase text-xs sm:text-sm bg-white"
                      />
                      <button
                        type="button"
                        disabled={busy || joinCode.trim().length < 4}
                        onClick={handleJoinRoom}
                        className="chubby-btn min-h-[38px] py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-bold text-xs sm:text-sm border-b-4 border-emerald-700 cursor-pointer disabled:opacity-50"
                      >
                        Gabung Room
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <div className="text-[10px] sm:text-[11px] font-bold text-slate-500 text-center shrink-0">
                Bisa campur pemain online &amp; Bot di dalam room yang sama!
              </div>
            </div>
          ) : isInOnlineLobby ? (
            <div className="flex flex-col justify-between h-full min-h-0 gap-2">
              <div className="min-h-0 flex flex-col flex-1 overflow-hidden">
                <div className="flex items-center justify-between gap-1.5 flex-wrap shrink-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={handleCopyRoomCode}
                      title="Salin kode room"
                      className="chubby-btn px-2.5 py-1 min-h-[32px] rounded-xl bg-amber-200 text-amber-950 font-display font-bold tracking-widest text-sm sm:text-base cursor-pointer"
                    >
                      #{roomCode}
                    </button>
                    <button
                      type="button"
                      onClick={handleShareRoomLink}
                      className="chubby-btn px-2.5 py-1 min-h-[32px] rounded-xl bg-sky-500 text-white border-b-2 border-sky-700 font-display font-bold text-xs cursor-pointer"
                    >
                      {shareFeedback ?? 'Bagikan Link'}
                    </button>
                    <span
                      className={`text-[10px] sm:text-[11px] font-extrabold px-2 py-0.5 rounded-full ${
                        netStatus === 'connected'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {netStatus === 'connected' ? 'Terhubung' : 'Menghubungkan...'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={leaveToLobby}
                    className="chubby-btn px-2.5 py-1 min-h-[32px] rounded-xl bg-rose-100 text-rose-700 border border-rose-300 font-display font-bold text-xs cursor-pointer"
                  >
                    Keluar
                  </button>
                </div>

                <div className="mt-2 overflow-y-auto overscroll-contain touch-pan-y pr-0.5 min-h-0 flex-1">
                  <div className="grid grid-cols-2 gap-1.5 sm:gap-2 items-start">
                  {gameState.players.map((p) => (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between p-2 rounded-xl border-2 ${
                        p.id === localPlayerId
                          ? 'border-sky-300 bg-sky-50/70'
                          : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="font-display font-bold text-xs truncate">
                            {p.name}
                          </span>
                          {p.id === localPlayerId && (
                            <span className="px-1 rounded bg-sky-500 text-white text-[9px] font-extrabold shrink-0">
                              KAMU
                            </span>
                          )}
                          {p.id === hostPlayerId && (
                            <span className="px-1 rounded bg-amber-300 text-amber-950 text-[9px] font-extrabold shrink-0">
                              HOST
                            </span>
                          )}
                          {p.isBot && (
                            <span className="px-1 rounded bg-slate-200 text-[9px] font-extrabold shrink-0">
                              BOT
                            </span>
                          )}
                          {!p.isBot && !p.connected && (
                            <span className="px-1 rounded bg-rose-200 text-rose-800 text-[9px] font-extrabold shrink-0">
                              OFF
                            </span>
                          )}
                        </div>
                        {p.id === localPlayerId ? (
                          <select
                            value={p.pawn}
                            onChange={(e) => {
                              const nextPawn = e.target.value as PawnId;
                              handleOnlinePawnChange(nextPawn);
                              updateOnlinePawn(nextPawn);
                            }}
                            className="mt-1 text-[11px] font-bold bg-white border border-slate-300 rounded-lg px-1.5 py-1 w-full"
                          >
                            {PAWN_ASSETS.map((pa) => (
                              <option key={pa.id} value={pa.id}>
                                {pa.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div className="text-[11px] font-bold text-slate-500 mt-0.5 truncate">
                            {PAWN_ASSETS.find((pa) => pa.id === p.pawn)?.name}
                          </div>
                        )}
                      </div>
                      {isHost && p.id !== hostPlayerId && (
                        <button
                          type="button"
                          onClick={() => removeOnlineSeat(p.id)}
                          aria-label={`Keluarkan ${p.name}`}
                          className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-xs font-extrabold text-rose-600 hover:bg-rose-100 cursor-pointer shrink-0 ml-1"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 shrink-0">
                {isHost && gameState.players.length < 4 ? (
                  <button
                    type="button"
                    onClick={() => addOnlineBot('pintar')}
                    className="chubby-btn min-h-[38px] py-2 px-3 rounded-xl bg-amber-400 text-amber-950 font-display font-bold text-xs border-b-4 border-amber-600 cursor-pointer"
                  >
                    + Tambah Bot
                  </button>
                ) : (
                  <span className="text-[11px] sm:text-xs font-bold text-slate-500">
                    {isHost ? 'Maks 4 pemain tercapai' : 'Menunggu Host memulai...'}
                  </span>
                )}

                {isHost && (
                  <button
                    type="button"
                    disabled={gameState.players.length < 2}
                    onClick={() => {
                      tryMobileAutoFullscreen();
                      dispatchIntent({ type: 'START_GAME' });
                    }}
                    className="chubby-btn min-h-[40px] py-2 px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-bold text-sm border-b-4 border-emerald-700 cursor-pointer disabled:opacity-50"
                  >
                    MULAI MAIN!
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col justify-between h-full min-h-0 gap-2">
              <div className="min-h-0 flex flex-col flex-1 overflow-hidden">
                <div className="flex items-center justify-between mb-1.5 shrink-0">
                  <span className="font-display text-xs sm:text-sm font-bold text-slate-800">
                    Daftar Pemain ({seats.length}/4)
                  </span>
                  {seats.length < 4 && (
                    <button
                      type="button"
                      onClick={addLocalSeat}
                      className="chubby-btn px-2.5 py-1 min-h-[32px] rounded-xl bg-amber-400 text-amber-950 font-display font-bold text-xs border-b-2 border-amber-600 cursor-pointer"
                    >
                      + Tambah
                    </button>
                  )}
                </div>

                <div className="overflow-y-auto overscroll-contain touch-pan-y pr-0.5 min-h-0 flex-1">
                  <div className="grid grid-cols-2 gap-1.5 sm:gap-2 items-start">
                  {seats.map((seat, idx) => (
                    <div
                      key={seat.id}
                      className="p-2 rounded-2xl border-2 border-amber-200 bg-amber-50/60 flex flex-col gap-1.5"
                    >
                      <div className="flex items-center gap-1">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: seat.color }}
                        />
                        <input
                          value={seat.name}
                          maxLength={14}
                          onChange={(e) => updateSeat(seat.id, { name: e.target.value })}
                          className="min-w-0 flex-1 bg-white px-2 py-1 rounded-lg border border-slate-200 font-bold text-xs"
                        />
                        {seats.length > 2 && idx > 0 && (
                          <button
                            type="button"
                            onClick={() => removeLocalSeat(seat.id)}
                            aria-label={`Hapus ${seat.name}`}
                            className="min-w-[28px] min-h-[28px] flex items-center justify-center rounded-lg text-rose-500 hover:bg-rose-100 font-bold text-xs cursor-pointer shrink-0"
                          >
                            ✕
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <select
                          value={seat.pawn}
                          onChange={(e) => updateSeat(seat.id, { pawn: e.target.value as PawnId })}
                          className="flex-1 min-w-0 text-[11px] font-bold bg-white border border-slate-200 rounded-lg px-1.5 py-1"
                        >
                          {PAWN_ASSETS.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>

                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => updateSeat(seat.id, { isBot: !seat.isBot })}
                            className={`px-2 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer shrink-0 ${
                              seat.isBot
                                ? 'bg-indigo-500 text-white'
                                : 'bg-emerald-500 text-white'
                            }`}
                          >
                            {seat.isBot ? 'BOT' : 'MANUSIA'}
                          </button>
                        )}

                        {seat.isBot && (
                          <select
                            value={seat.botDifficulty}
                            onChange={(e) =>
                              updateSeat(seat.id, {
                                botDifficulty: e.target.value as BotDifficulty,
                              })
                            }
                            className="text-[10px] font-extrabold bg-white border border-slate-200 rounded-lg px-1 py-1 shrink-0"
                          >
                            <option value="santai">Santai</option>
                            <option value="pintar">Pintar</option>
                            <option value="taipan">Taipan</option>
                          </select>
                        )}
                      </div>
                    </div>
                  ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleStartLocal}
                className="chubby-btn w-full min-h-[42px] py-2.5 sm:py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-bold text-base sm:text-lg border-b-4 border-emerald-700 cursor-pointer shadow-lg shrink-0"
              >
                MULAI MONOPOLY PARTY!
              </button>
            </div>
          )}
        </div>
      </div>

      {showSafariFsGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-3"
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
