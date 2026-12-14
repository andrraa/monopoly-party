import { useEffect, useMemo, useRef, useState } from 'react';
import { GROUP_COLORS, formatRupiah, getTile } from '@shared/data/boardIndonesia';
import { calculateNetWorth, calculateRent, getPlayerProperties } from '@shared/engine/rules';
import type { GameState, PaymentNotice, PlayerState } from '@shared/types/game';
import { getPawnMeta } from '../assets/manifest';
import { useGameStore } from '../store/gameStore';
import { DiceRollControl } from './DiceRollControl';
import { CharacterAvatar } from './PasarMalamArt';

type SideTab = 'aset' | 'tukar' | 'catatan';

function PlayerHudCard({
  player,
  displayedCash,
  ownedCount,
  isTurn,
  isLocal,
  onInspect,
}: {
  player: PlayerState;
  displayedCash: number;
  ownedCount: number;
  isTurn: boolean;
  isLocal: boolean;
  onInspect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onInspect}
      className={`pm-transition flex items-center gap-2.5 min-w-0 w-full text-left rounded-2xl p-2.5 border-2 cursor-pointer ${
        player.bankrupt
          ? 'bg-[rgba(6,17,36,0.4)] border-[var(--line)] opacity-55'
          : isTurn
          ? 'border-[var(--kunyit)] bg-gradient-to-b from-[#27457a] to-[var(--night3)]'
          : 'border-[var(--line)] bg-gradient-to-b from-[var(--night3)] to-[var(--night2)] hover:border-[var(--kunyit)]/50'
      }`}
    >
      <div
        className="w-[50px] h-[50px] shrink-0 rounded-[13px] bg-[var(--cream)] grid place-items-center overflow-hidden p-0.5"
        style={{ border: `3px solid ${player.color}` }}
      >
        <CharacterAvatar pawnId={player.pawn} />
      </div>
      <div className="min-w-0 flex-1 leading-snug">
        <div className="flex items-center gap-1 min-w-0">
          <b className="text-[length:var(--text-body)] text-[color:var(--cream)] truncate block">
            {player.name}
          </b>
          {isLocal && (
            <span className="text-[11px] font-bold text-[color:var(--muted)] shrink-0">(Kamu)</span>
          )}
        </div>
        <div className="font-display font-bold text-[color:var(--kunyit)] text-[1.05rem] tabular-nums leading-tight">
          {formatRupiah(displayedCash)}
        </div>
        <div className="text-[color:var(--muted)] text-[length:var(--text-sm)] leading-tight">
          {ownedCount} properti
          {player.inJail ? ' · Di sel' : player.bankrupt ? ' · Bangkrut' : ''}
        </div>
        {isTurn && !player.bankrupt && (
          <div className="text-[color:var(--kunyit)] text-[length:var(--text-sm)] font-extrabold leading-tight mt-0.5">
            Giliran jalan
          </div>
        )}
      </div>
    </button>
  );
}

function getDefaultAssetOwnerId(
  mode: 'solo' | 'pass_and_play' | 'online',
  gameState: GameState,
  localPlayerId: string | null
): string {
  // Never jump the Asset panel to a Bot during bot turns!
  if (mode === 'online' && localPlayerId) {
    return localPlayerId;
  }
  if (mode === 'solo') {
    const human = gameState.players.find((p) => !p.isBot) ?? gameState.players[0];
    return human?.id ?? '';
  }
  // Pass & Play: follow human turn smoothly
  const current = gameState.players[gameState.currentPlayerIndex];
  if (current && !current.isBot) return current.id;
  return gameState.players[0]?.id ?? '';
}

export function HudOverlay() {
  const {
    mode,
    gameState,
    localPlayerId,
    lowQuality,
    soundMuted,
    activeDrawer,
    diceAnimating,
    pawnAnimating,
    awaitingPawnMove,
    displayCash,
    toggleLowQuality,
    toggleSoundMuted,
    setActiveDrawer,
    setInspectedTile,
    leaveToLobby,
  } = useGameStore();

  const [sideTab, setSideTab] = useState<SideTab>('aset');
  const [inspectedPlayerId, setInspectedPlayerId] = useState<string | null>(null);
  const [manualAssetOwnerId, setManualAssetOwnerId] = useState<string | null>(null);
  const [paymentToast, setPaymentToast] = useState<PaymentNotice | null>(null);
  const lastPaymentIdRef = useRef<number>(gameState.lastPayment?.id ?? 0);

  useEffect(() => {
    const payment = gameState.lastPayment;
    if (!payment || payment.id === lastPaymentIdRef.current) return;
    lastPaymentIdRef.current = payment.id;
    setPaymentToast(payment);
    const timer = window.setTimeout(() => setPaymentToast(null), 2600);
    return () => clearTimeout(timer);
  }, [gameState.lastPayment]);

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const currentTile = currentPlayer ? getTile(currentPlayer.position) : null;
  const latestLog = gameState.logs[gameState.logs.length - 1];

  const defaultAssetOwnerId = getDefaultAssetOwnerId(mode, gameState, localPlayerId);
  const resolvedAssetOwnerId =
    manualAssetOwnerId && gameState.players.some((p) => p.id === manualAssetOwnerId)
      ? manualAssetOwnerId
      : defaultAssetOwnerId;

  const assetOwner = useMemo(
    () => gameState.players.find((p) => p.id === resolvedAssetOwnerId) ?? gameState.players[0],
    [gameState.players, resolvedAssetOwnerId]
  );

  const assetIndices = useMemo(
    () => (assetOwner ? getPlayerProperties(gameState, assetOwner.id) : []),
    [gameState, assetOwner]
  );

  const inspectedPlayer = useMemo(
    () =>
      inspectedPlayerId
        ? gameState.players.find((p) => p.id === inspectedPlayerId) ?? null
        : null,
    [gameState.players, inspectedPlayerId]
  );

  const canStartTrade =
    Boolean(currentPlayer) &&
    !currentPlayer.isBot &&
    (mode !== 'online' || (Boolean(localPlayerId) && currentPlayer.id === localPlayerId)) &&
    (gameState.phase === 'PRE_ROLL' || gameState.phase === 'TILE_ACTION') &&
    !gameState.pendingTileAction;

  return (
    <aside className="grid gap-4" aria-label="Panel status dan kontrol permainan">
      {/* 2x2 Player HUD Cards */}
      <div className="grid grid-cols-2 gap-2.5">
        {gameState.players.map((p, idx) => (
          <PlayerHudCard
            key={p.id}
            player={p}
            displayedCash={displayCash[p.id] ?? p.cash}
            ownedCount={getPlayerProperties(gameState, p.id).length}
            isTurn={idx === gameState.currentPlayerIndex}
            isLocal={
              mode === 'online'
                ? p.id === localPlayerId
                : mode === 'solo' && !p.isBot
            }
            onInspect={() => setInspectedPlayerId(p.id)}
          />
        ))}
      </div>

      {/* Action Card */}
      <div className="pm-panel p-4 sm:p-[18px]">
        {currentPlayer && currentTile && (
          <p className="text-[color:var(--muted)] text-[length:var(--text-sm)] leading-relaxed">
            {diceAnimating ? (
              <>
                Sekarang giliran <b className="text-[color:var(--cream)]">{currentPlayer.name}</b> (
                {getPawnMeta(currentPlayer.pawn).name}), sedang mengocok dadu...
              </>
            ) : pawnAnimating || awaitingPawnMove ? (
              <>
                Sekarang giliran <b className="text-[color:var(--cream)]">{currentPlayer.name}</b> (
                {getPawnMeta(currentPlayer.pawn).name}), pion berjalan menuju{' '}
                <b className="text-[color:var(--cream)]">{currentTile.name}</b>...
              </>
            ) : (
              <>
                Sekarang giliran <b className="text-[color:var(--cream)]">{currentPlayer.name}</b> (
                {getPawnMeta(currentPlayer.pawn).name}), berdiri di{' '}
                <b className="text-[color:var(--cream)]">{currentTile.name}</b>.
              </>
            )}
          </p>
        )}

        <DiceRollControl />

        <div className="text-[color:var(--muted)] text-[length:var(--text-sm)] mt-2.5 text-center min-h-[1.25rem]">
          {diceAnimating ? (
            <span className="text-[color:var(--kunyit)] font-semibold">
              Mengocok dadu...
            </span>
          ) : paymentToast ? (
            <span className="text-[color:var(--kunyit)] font-semibold tabular-nums">
              {paymentToast.reason} ({formatRupiah(paymentToast.amount)})
            </span>
          ) : gameState.lastDice ? (
            <span>
              Dadu terakhir:{' '}
              <b className="text-[color:var(--cream)] tabular-nums">
                {gameState.lastDice[0]} + {gameState.lastDice[1]} ={' '}
                {gameState.lastDice[0] + gameState.lastDice[1]}
              </b>
              {gameState.lastDice[0] === gameState.lastDice[1] ? ' (Kembar)' : ''}
            </span>
          ) : latestLog ? (
            <span>{latestLog.message}</span>
          ) : (
            <span>Kocok dadu untuk memulai giliran.</span>
          )}
        </div>
      </div>

      {/* 3-Tab Side Panel: Aset | Tukar | Catatan */}
      <div>
        <div
          className="flex bg-[rgba(6,17,36,0.72)] border border-[var(--line)] rounded-[14px] p-1"
          role="tablist"
          aria-label="Ringkasan permainan"
        >
          {(
            [
              ['aset', 'Aset'],
              ['tukar', 'Tukar'],
              ['catatan', 'Catatan'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={sideTab === id}
              aria-pressed={sideTab === id}
              onClick={() => setSideTab(id)}
              className={`pm-transition flex-1 min-h-[44px] rounded-[10px] font-bold text-[length:var(--text-body)] cursor-pointer ${
                sideTab === id
                  ? 'bg-[var(--cream)] text-[color:var(--ink)]'
                  : 'text-[color:var(--muted)] hover:text-[color:var(--cream)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="pm-surface mt-2.5 p-3.5 min-h-[192px] max-h-[300px] overflow-y-auto">
          {sideTab === 'aset' && assetOwner && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[length:var(--text-sm)] text-[color:var(--muted)]">
                  Aset milik <b className="text-[color:var(--cream)]">{assetOwner.name}</b>
                </span>
                <div className="flex items-center gap-2">
                  {gameState.players.length > 1 && (
                    <select
                      aria-label="Lihat aset pemain"
                      value={assetOwner.id}
                      onChange={(e) => setManualAssetOwnerId(e.target.value)}
                      className="min-h-[44px] bg-[rgba(6,17,36,0.8)] border border-[var(--line)] rounded-lg px-2.5 py-1 text-[length:var(--text-sm)] text-[color:var(--cream)] font-semibold"
                    >
                      {gameState.players.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveDrawer('properties')}
                    className="min-h-[44px] px-2.5 text-[length:var(--text-sm)] font-bold text-[color:var(--kunyit)] hover:underline cursor-pointer shrink-0"
                  >
                    Kelola
                  </button>
                </div>
              </div>

              {assetIndices.length === 0 ? (
                <p className="text-[color:var(--muted)] text-[length:var(--text-sm)] leading-relaxed py-3">
                  Belum punya properti. Kocok dadu dan beli kota pertamamu.
                </p>
              ) : (
                <div>
                  {assetIndices.map((idx) => {
                    const tile = getTile(idx);
                    const prop = gameState.properties[idx];
                    const rent = calculateRent(gameState, idx, 7);
                    const swatchColor = tile.group
                      ? GROUP_COLORS[tile.group]
                      : tile.type === 'transport'
                      ? '#33415e'
                      : '#12907f';
                    const houseLabel = prop.mortgaged
                      ? 'Digadai'
                      : prop.houses === 5
                      ? 'Hotel'
                      : prop.houses > 0
                      ? `${prop.houses} rumah joglo`
                      : null;

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setInspectedTile(idx)}
                        className="pm-transition flex items-center gap-2.5 w-full text-left py-2 border-b border-[var(--line)] last:border-b-0 hover:bg-white/5 rounded-lg px-1 cursor-pointer"
                      >
                        <span
                          className="w-3.5 h-5 rounded shrink-0"
                          style={{ backgroundColor: swatchColor }}
                        />
                        <b className="flex-1 min-w-0 truncate text-[length:var(--text-body)] text-[color:var(--cream)]">
                          {tile.shortName}
                        </b>
                        <span className="text-[color:var(--muted)] text-[length:var(--text-sm)] tabular-nums text-right shrink-0">
                          {houseLabel ? `${houseLabel}, ` : ''}
                          {prop.mortgaged ? '' : `sewa ${formatRupiah(rent)}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {sideTab === 'tukar' && (
            <div className="space-y-3">
              <p className="text-[color:var(--muted)] text-[length:var(--text-sm)] leading-relaxed">
                Tukar properti dan uang dengan pemain lain.{' '}
                {gameState.players
                  .filter((p) => !p.bankrupt && p.id !== assetOwner?.id)
                  .map((p) => `${p.name} punya ${getPlayerProperties(gameState, p.id).length} properti`)
                  .join(', ')}
                .
              </p>

              <button
                type="button"
                disabled={!canStartTrade}
                onClick={() => setActiveDrawer('trade')}
                className="pm-transition w-full min-h-[44px] rounded-xl bg-[var(--biru)] hover:bg-[#3579c4] text-white font-display font-bold text-[length:var(--text-body)] disabled:opacity-45 cursor-pointer"
              >
                {canStartTrade
                  ? 'Ajukan Tukar Properti'
                  : 'Tukar tersedia saat giliranmu'}
              </button>
            </div>
          )}

          {sideTab === 'catatan' && (
            <div>
              {gameState.logs.length === 0 ? (
                <p className="text-[color:var(--muted)] text-[length:var(--text-sm)]">
                  Belum ada catatan. Kocok dadu untuk memulai.
                </p>
              ) : (
                <ul className="list-none m-0 p-0 grid gap-2 text-[length:var(--text-sm)]">
                  {[...gameState.logs]
                    .reverse()
                    .slice(0, 12)
                    .map((entry) => (
                      <li
                        key={entry.id}
                        className="text-[color:var(--muted)] leading-relaxed border-b border-[var(--line)] pb-1.5 last:border-b-0"
                      >
                        {entry.message}
                      </li>
                    ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Player Detail Modal */}
      {inspectedPlayer && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#040b18]/75 p-4"
          onClick={() => setInspectedPlayerId(null)}
        >
          <div
            className="pm-panel max-w-md w-full p-5 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-14 h-14 shrink-0 rounded-[14px] bg-[var(--cream)] grid place-items-center overflow-hidden p-0.5"
                  style={{ border: `3px solid ${inspectedPlayer.color}` }}
                >
                  <CharacterAvatar pawnId={inspectedPlayer.pawn} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display font-bold text-[length:var(--text-heading)] text-[color:var(--cream)] truncate">
                    {inspectedPlayer.name}
                  </h3>
                  <p className="text-[length:var(--text-sm)] text-[color:var(--muted)] truncate">
                    {getPawnMeta(inspectedPlayer.pawn).name} · Di{' '}
                    {getTile(inspectedPlayer.position).name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedPlayerId(null)}
                className="min-h-[44px] px-3.5 rounded-xl bg-[rgba(6,17,36,0.72)] border border-[var(--line)] text-[color:var(--cream)] font-bold text-[length:var(--text-sm)] cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="pm-surface p-2.5">
                <div className="text-[length:var(--text-sm)] text-[color:var(--muted)]">Saldo</div>
                <div className="font-display font-bold text-[length:var(--text-body)] text-[color:var(--kunyit)] tabular-nums mt-0.5">
                  {formatRupiah(inspectedPlayer.cash)}
                </div>
              </div>
              <div className="pm-surface p-2.5">
                <div className="text-[length:var(--text-sm)] text-[color:var(--muted)]">Total aset</div>
                <div className="font-display font-bold text-[length:var(--text-body)] text-[color:var(--cream)] tabular-nums mt-0.5">
                  {formatRupiah(calculateNetWorth(gameState, inspectedPlayer.id))}
                </div>
              </div>
              <div className="pm-surface p-2.5">
                <div className="text-[length:var(--text-sm)] text-[color:var(--muted)]">Kartu bebas</div>
                <div className="font-display font-bold text-[length:var(--text-body)] text-[#7fd1c0] tabular-nums mt-0.5">
                  {inspectedPlayer.jailFreeCards} kartu
                </div>
              </div>
            </div>

            <div>
              <div className="text-[length:var(--text-sm)] font-bold text-[color:var(--muted)] mb-2">
                Properti dimiliki ({getPlayerProperties(gameState, inspectedPlayer.id).length})
              </div>
              {getPlayerProperties(gameState, inspectedPlayer.id).length === 0 ? (
                <div className="pm-surface py-4 text-center text-[length:var(--text-sm)] text-[color:var(--muted)]">
                  Belum memiliki properti.
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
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
                        className="pm-surface pm-transition flex items-center gap-2 px-3 py-1.5 text-[length:var(--text-sm)] font-bold text-[color:var(--cream)] hover:border-[var(--kunyit)] cursor-pointer"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: tile.group ? GROUP_COLORS[tile.group] : '#5aa9d6',
                          }}
                        />
                        <span>{tile.shortName}</span>
                        {prop.mortgaged ? (
                          <span className="text-[color:var(--muted)]">(Gadai)</span>
                        ) : prop.houses === 5 ? (
                          <span className="text-[color:var(--kunyit)]">Hotel</span>
                        ) : prop.houses > 0 ? (
                          <span className="text-[#7fd1c0]">{prop.houses}R</span>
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

      {/* Settings Modal */}
      {activeDrawer === 'settings' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#040b18]/75 p-4"
          onClick={() => setActiveDrawer('none')}
        >
          <div
            className="pm-panel max-w-md w-full p-5 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-[length:var(--text-heading)] text-[color:var(--cream)]">
                Pengaturan permainan
              </h3>
              <button
                type="button"
                onClick={() => setActiveDrawer('none')}
                className="min-h-[44px] px-3.5 rounded-xl bg-[rgba(6,17,36,0.72)] border border-[var(--line)] text-[color:var(--cream)] font-bold text-[length:var(--text-sm)] cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <div className="pm-surface p-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="font-bold text-[length:var(--text-body)] text-[color:var(--cream)]">
                  Efek suara
                </div>
                <div className="text-[length:var(--text-sm)] text-[color:var(--muted)]">
                  Suara dadu, langkah pion, dan transaksi
                </div>
              </div>
              <button
                type="button"
                onClick={toggleSoundMuted}
                className={`pm-transition min-h-[44px] px-4 rounded-full font-bold text-[length:var(--text-sm)] cursor-pointer ${
                  soundMuted
                    ? 'bg-[rgba(6,17,36,0.72)] text-[color:var(--muted)] border border-[var(--line)]'
                    : 'bg-[var(--daun)] text-white'
                }`}
              >
                {soundMuted ? 'Mati' : 'Aktif'}
              </button>
            </div>

            <div className="pm-surface p-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="font-bold text-[length:var(--text-body)] text-[color:var(--cream)]">
                  Kualitas grafis 3D
                </div>
                <div className="text-[length:var(--text-sm)] text-[color:var(--muted)]">
                  Pilih Hemat jika perangkat terasa hangat
                </div>
              </div>
              <button
                type="button"
                onClick={toggleLowQuality}
                className={`pm-transition min-h-[44px] px-4 rounded-full font-bold text-[length:var(--text-sm)] cursor-pointer ${
                  lowQuality
                    ? 'bg-[var(--kunyit)] text-[#3a2703]'
                    : 'bg-[var(--biru)] text-white'
                }`}
              >
                {lowQuality ? 'Hemat' : 'HD'}
              </button>
            </div>

            <div className="pm-surface p-3.5 text-[length:var(--text-sm)] text-[color:var(--muted)] leading-relaxed">
              <div className="font-bold text-[color:var(--cream)] mb-1">Aturan singkat</div>
              <div>
                Ronde {gameState.round}/{gameState.settings.maxRounds}. Putaran pertama maksimal 2
                rumah joglo, setelah melewati MULAI maksimal 3 rumah, kunjungan berikutnya bisa
                membangun Hotel (kebal ambil alih).
              </div>
            </div>

            <button
              type="button"
              onClick={leaveToLobby}
              className="pm-cta-brick w-full rounded-2xl py-3 text-[1.1rem] cursor-pointer"
            >
              Keluar
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
