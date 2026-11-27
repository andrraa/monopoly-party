import { useState } from 'react';
import { PLAYER_COLORS } from '@shared/data/boardIndonesia';
import type { BotDifficulty, LobbySeatConfig, PawnId } from '@shared/types/game';
import { PAWN_ASSETS } from '../assets/manifest';
import { useGameStore } from '../store/gameStore';

type TabMode = 'solo' | 'pass_and_play' | 'online';

export function LobbyScreen() {
  const {
    mode,
    gameState,
    roomCode,
    localPlayerId,
    hostPlayerId,
    netStatus,
    errorBanner,
    clearError,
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

  const [tab, setTab] = useState<TabMode>(mode);
  const [fastMode, setFastMode] = useState(false);
  const [onlineName, setOnlineName] = useState('Andra');
  const [onlinePawn, setOnlinePawn] = useState<PawnId>('komodo');
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);

  const [seats, setSeats] = useState<LobbySeatConfig[]>([
    { id: 'p1', name: 'Kamu', pawn: 'komodo', color: PLAYER_COLORS[0], isBot: false, botDifficulty: 'pintar', connected: true },
    { id: 'p2', name: 'Bot Ondel', pawn: 'ondel', color: PLAYER_COLORS[1], isBot: true, botDifficulty: 'pintar', connected: true },
    { id: 'p3', name: 'Bot Bakso', pawn: 'bakso', color: PLAYER_COLORS[2], isBot: true, botDifficulty: 'santai', connected: true },
  ]);

  const handleTabChange = (nextTab: TabMode) => {
    setTab(nextTab);
    clearError();
    if (nextTab === 'solo') {
      setSeats((prev) =>
        prev.map((s, idx) =>
          idx === 0
            ? { ...s, isBot: false, name: s.name.startsWith('Bot') ? 'Kamu' : s.name }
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
    startLocalGame(tab === 'pass_and_play' ? 'pass_and_play' : 'solo', seats, {
      fastMode,
      maxRounds: 25,
      turnTimerSec: fastMode ? 30 : 0,
    });
  };

  const handleCreateRoom = async () => {
    setBusy(true);
    await createOnlineRoom(onlineName || 'Host', onlinePawn, fastMode);
    setBusy(false);
  };

  const handleJoinRoom = async () => {
    if (!joinCode.trim()) return;
    setBusy(true);
    await joinOnlineRoom(joinCode, onlineName || 'Tamu', onlinePawn);
    setBusy(false);
  };

  const isInOnlineLobby = mode === 'online' && Boolean(roomCode);
  const isHost = localPlayerId === hostPlayerId;

  return (
    <div className="relative w-full h-full bg-gradient-to-br from-sky-400 via-cyan-300 to-amber-200 flex items-center justify-center safe-hud overflow-hidden">
      {/* Decorative clouds */}
      <div className="pointer-events-none absolute -top-10 -left-10 w-56 h-56 rounded-full bg-white/30 blur-xl" />
      <div className="pointer-events-none absolute -bottom-12 -right-10 w-64 h-64 rounded-full bg-amber-300/35 blur-xl" />

      <div className="chubby-card rounded-3xl w-full max-w-4xl h-full max-h-[410px] p-4 grid grid-cols-12 gap-3 text-slate-800">
        {/* Left Column: Branding + Mode + Rules */}
        <div className="col-span-5 flex flex-col justify-between bg-amber-50/80 rounded-2xl p-3 border-2 border-amber-200">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-rose-500 text-white font-display text-xs font-bold shadow">
                3D CHUBBY
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500 text-white font-display text-xs font-bold shadow">
                PETA INDONESIA
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-1 leading-tight">
              Monopoly Party!
            </h1>
            <p className="text-xs font-bold text-slate-600 mt-0.5">
              Global Rules resmi • 2–4 Pemain • Siap Mobile Landscape
            </p>

            {/* Mode Tabs */}
            {!isInOnlineLobby && (
              <div className="grid grid-cols-3 gap-1.5 mt-3">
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
                    className={`chubby-btn py-2 px-1 rounded-xl font-display text-xs font-bold border-b-4 cursor-pointer ${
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
            <label className="mt-3 flex items-center justify-between bg-white rounded-xl p-2.5 border-2 border-amber-200 cursor-pointer">
              <div>
                <div className="font-display text-xs font-bold text-slate-800">
                  Fast Mode (Party 25 Ronde)
                </div>
                <div className="text-[11px] font-semibold text-slate-500">
                  +2 properti acak di awal &amp; batas ronde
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
                className="w-5 h-5 accent-emerald-500 cursor-pointer"
              />
            </label>
          </div>

          {errorBanner && (
            <div className="mt-2 px-2.5 py-1.5 rounded-xl bg-rose-100 border border-rose-300 text-rose-800 text-xs font-bold">
              {errorBanner}
            </div>
          )}

          <div className="text-[11px] font-bold text-slate-500 flex items-center justify-between pt-1">
            <span>Modal: Rp 1.500K • 32 Rumah / 12 Hotel</span>
            <span>Lelang Wajib</span>
          </div>
        </div>

        {/* Right Column: Seats or Online Join/Lobby */}
        <div className="col-span-7 flex flex-col justify-between bg-white/85 rounded-2xl p-3 border-2 border-amber-200 overflow-hidden">
          {tab === 'online' && !isInOnlineLobby ? (
            <div className="flex flex-col justify-between h-full">
              <div className="space-y-2.5">
                <div className="font-display text-base font-bold text-slate-800">
                  Main Online via Room Code (Cloudflare Gratis)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-extrabold text-slate-500 uppercase">
                      Nama Pemain
                    </label>
                    <input
                      value={onlineName}
                      maxLength={16}
                      onChange={(e) => setOnlineName(e.target.value)}
                      className="w-full mt-0.5 px-3 py-1.5 rounded-xl border-2 border-slate-200 font-bold text-sm focus:border-sky-400 outline-none"
                      placeholder="Nama kamu"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-extrabold text-slate-500 uppercase">
                      Pion Chubby
                    </label>
                    <select
                      value={onlinePawn}
                      onChange={(e) => setOnlinePawn(e.target.value as PawnId)}
                      className="w-full mt-0.5 px-2.5 py-1.5 rounded-xl border-2 border-slate-200 font-bold text-sm bg-white"
                    >
                      {PAWN_ASSETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <div className="p-2.5 rounded-2xl bg-sky-50 border-2 border-sky-200 flex flex-col justify-between gap-2">
                    <div className="text-xs font-bold text-sky-900">
                      Buat room baru &amp; bagikan kode ke temanmu
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleCreateRoom}
                      className="chubby-btn py-2.5 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-display font-bold text-sm border-b-4 border-sky-700 cursor-pointer disabled:opacity-50"
                    >
                      {busy ? 'Membuat...' : 'Buat Room Baru'}
                    </button>
                  </div>

                  <div className="p-2.5 rounded-2xl bg-emerald-50 border-2 border-emerald-200 flex flex-col justify-between gap-2">
                    <input
                      value={joinCode}
                      maxLength={6}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="KODE ROOM (6 HURUF)"
                      className="w-full px-2.5 py-1.5 rounded-xl border-2 border-emerald-300 font-display font-bold text-center tracking-widest uppercase text-sm bg-white"
                    />
                    <button
                      type="button"
                      disabled={busy || joinCode.trim().length < 4}
                      onClick={handleJoinRoom}
                      className="chubby-btn py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-bold text-sm border-b-4 border-emerald-700 cursor-pointer disabled:opacity-50"
                    >
                      Gabung Room
                    </button>
                  </div>
                </div>
              </div>
              <div className="text-[11px] font-bold text-slate-500 text-center">
                Bisa campur pemain online &amp; Bot di dalam room yang sama!
              </div>
            </div>
          ) : isInOnlineLobby ? (
            <div className="flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-500">KODE ROOM:</span>
                    <span className="px-3 py-0.5 rounded-xl bg-amber-200 text-amber-900 font-display font-bold tracking-widest text-base">
                      {roomCode}
                    </span>
                    <span
                      className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full ${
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
                    className="text-xs font-bold text-rose-600 underline cursor-pointer"
                  >
                    Keluar
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 mt-2">
                  {gameState.players.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between p-2 rounded-xl border-2 border-slate-200 bg-slate-50"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="font-display font-bold text-xs truncate">
                            {p.name}
                          </span>
                          {p.isBot && (
                            <span className="px-1.5 py-0.2 rounded bg-slate-200 text-[10px] font-extrabold">
                              BOT
                            </span>
                          )}
                        </div>
                        {p.id === localPlayerId ? (
                          <select
                            value={p.pawn}
                            onChange={(e) => updateOnlinePawn(e.target.value as PawnId)}
                            className="mt-1 text-[11px] font-bold bg-white border rounded px-1.5 py-0.5"
                          >
                            {PAWN_ASSETS.map((pa) => (
                              <option key={pa.id} value={pa.id}>
                                {pa.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div className="text-[11px] font-bold text-slate-500">
                            {PAWN_ASSETS.find((pa) => pa.id === p.pawn)?.name}
                          </div>
                        )}
                      </div>
                      {isHost && p.isBot && (
                        <button
                          type="button"
                          onClick={() => removeOnlineSeat(p.id)}
                          className="text-xs font-bold text-rose-500 px-2 cursor-pointer"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                {isHost && gameState.players.length < 4 ? (
                  <button
                    type="button"
                    onClick={() => addOnlineBot('pintar')}
                    className="chubby-btn py-2 px-3 rounded-xl bg-amber-400 text-amber-950 font-display font-bold text-xs border-b-4 border-amber-600 cursor-pointer"
                  >
                    + Tambah Bot
                  </button>
                ) : (
                  <span className="text-xs font-bold text-slate-500">
                    {isHost ? 'Maks 4 pemain tercapai' : 'Menunggu Host memulai...'}
                  </span>
                )}

                {isHost && (
                  <button
                    type="button"
                    disabled={gameState.players.length < 2}
                    onClick={() => dispatchIntent({ type: 'START_GAME' })}
                    className="chubby-btn py-2.5 px-6 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-bold text-sm border-b-4 border-emerald-700 cursor-pointer disabled:opacity-50"
                  >
                    MULAI MAIN!
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-display text-sm font-bold text-slate-800">
                    Daftar Pemain ({seats.length}/4)
                  </span>
                  {seats.length < 4 && (
                    <button
                      type="button"
                      onClick={addLocalSeat}
                      className="chubby-btn px-3 py-1 rounded-xl bg-amber-400 text-amber-950 font-display font-bold text-xs border-b-2 border-amber-600 cursor-pointer"
                    >
                      + Tambah Pemain
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {seats.map((seat, idx) => (
                    <div
                      key={seat.id}
                      className="p-2 rounded-2xl border-2 border-amber-200 bg-amber-50/60 flex flex-col gap-1.5"
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: seat.color }}
                        />
                        <input
                          value={seat.name}
                          maxLength={14}
                          onChange={(e) => updateSeat(seat.id, { name: e.target.value })}
                          className="min-w-0 flex-1 bg-white px-2 py-0.5 rounded-lg border border-slate-200 font-bold text-xs"
                        />
                        {seats.length > 2 && idx > 0 && (
                          <button
                            type="button"
                            onClick={() => removeLocalSeat(seat.id)}
                            className="text-rose-500 font-bold text-xs px-1 cursor-pointer"
                          >
                            ✕
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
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
                            className={`px-2 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer ${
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
                            className="text-[10px] font-extrabold bg-white border border-slate-200 rounded-lg px-1 py-1"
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

              <button
                type="button"
                onClick={handleStartLocal}
                className="chubby-btn w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-bold text-lg border-b-4 border-emerald-700 cursor-pointer shadow-lg"
              >
                MULAI MONOPOLY PARTY!
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
