import { useState } from 'react';
import { GROUP_COLORS, formatRupiah, getTile } from '@shared/data/boardIndonesia';
import { getPlayerProperties, isTileTradeable } from '@shared/engine/rules';
import { useGameStore } from '../store/gameStore';

export function TradeModal() {
  const { mode, gameState, localPlayerId, activeDrawer, setActiveDrawer, dispatchIntent } =
    useGameStore();

  const [targetId, setTargetId] = useState<string>('');
  const [offerCash, setOfferCash] = useState(0);
  const [requestCash, setRequestCash] = useState(0);
  const [offerTiles, setOfferTiles] = useState<number[]>([]);
  const [requestTiles, setRequestTiles] = useState<number[]>([]);

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];

  // Incoming Trade Offer Modal
  if (gameState.phase === 'TRADE_OFFER' && gameState.pendingTrade) {
    const tr = gameState.pendingTrade;
    const fromP = gameState.players.find((p) => p.id === tr.fromPlayerId);
    const toP = gameState.players.find((p) => p.id === tr.toPlayerId);
    const canRespond =
      Boolean(toP) &&
      !toP!.isBot &&
      (mode !== 'online' || (Boolean(localPlayerId) && toP!.id === localPlayerId));

    if (!canRespond || !fromP || !toP) return null;

    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040b18]/75 p-4">
        <div className="pm-panel max-w-lg w-full p-5 space-y-4">
          <div>
            <h3 className="font-display font-extrabold text-[1.4rem] text-[color:var(--cream)]">
              Tawaran tukar dari {fromP.name}
            </h3>
            <p className="text-[length:var(--text-sm)] text-[color:var(--muted)] mt-0.5">
              Tinjau properti dan uang yang ditawarkan sebelum menerima.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="pm-surface p-3.5 space-y-1.5">
              <div className="text-[length:var(--text-sm)] font-bold text-[#7fd1c0]">
                {fromP.name} memberi:
              </div>
              <div className="font-display font-bold text-[1.15rem] text-[color:var(--kunyit)] tabular-nums">
                {formatRupiah(tr.offerCash)}
              </div>
              {tr.offerTiles.map((idx) => (
                <div key={idx} className="text-[length:var(--text-sm)] text-[color:var(--cream)]">
                  · {getTile(idx).name}
                </div>
              ))}
              {tr.offerJailCards > 0 && (
                <div className="text-[length:var(--text-sm)] text-[color:var(--cream)]">
                  · {tr.offerJailCards}x Kartu Bebas Penjara
                </div>
              )}
            </div>

            <div className="pm-surface p-3.5 space-y-1.5">
              <div className="text-[length:var(--text-sm)] font-bold text-[#ffb4a6]">
                {fromP.name} meminta:
              </div>
              <div className="font-display font-bold text-[1.15rem] text-[color:var(--kunyit)] tabular-nums">
                {formatRupiah(tr.requestCash)}
              </div>
              {tr.requestTiles.map((idx) => (
                <div key={idx} className="text-[length:var(--text-sm)] text-[color:var(--cream)]">
                  · {getTile(idx).name}
                </div>
              ))}
              {tr.requestJailCards > 0 && (
                <div className="text-[length:var(--text-sm)] text-[color:var(--cream)]">
                  · {tr.requestJailCards}x Kartu Bebas Penjara
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => dispatchIntent({ type: 'ACCEPT_TRADE' }, toP.id)}
              className="pm-cta-daun rounded-2xl py-3 text-[1.1rem] cursor-pointer"
            >
              Terima
            </button>
            <button
              type="button"
              onClick={() => dispatchIntent({ type: 'REJECT_TRADE' }, toP.id)}
              className="pm-cta-brick rounded-2xl py-3 text-[1.1rem] cursor-pointer"
            >
              Tolak
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (activeDrawer !== 'trade' || !currentPlayer) return null;

  const canInitiate =
    !currentPlayer.isBot &&
    (mode !== 'online' || (Boolean(localPlayerId) && currentPlayer.id === localPlayerId)) &&
    (gameState.phase === 'PRE_ROLL' || gameState.phase === 'TILE_ACTION') &&
    !gameState.pendingTileAction;

  const partners = gameState.players.filter((p) => !p.bankrupt && p.id !== currentPlayer.id);
  const selectedPartner = partners.find((p) => p.id === targetId) ?? partners[0];

  const myAllTiles = getPlayerProperties(gameState, currentPlayer.id);
  const partnerAllTiles = selectedPartner ? getPlayerProperties(gameState, selectedPartner.id) : [];

  const toggleTile = (list: number[], setList: (next: number[]) => void, idx: number) => {
    setList(list.includes(idx) ? list.filter((i) => i !== idx) : [...list, idx]);
  };

  const handleSubmit = () => {
    if (!selectedPartner) return;
    dispatchIntent(
      {
        type: 'PROPOSE_TRADE',
        offer: {
          toPlayerId: selectedPartner.id,
          offerCash,
          requestCash,
          offerTiles,
          requestTiles,
          offerJailCards: 0,
          requestJailCards: 0,
        },
      },
      currentPlayer.id
    );
    setOfferCash(0);
    setRequestCash(0);
    setOfferTiles([]);
    setRequestTiles([]);
    setActiveDrawer('none');
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#040b18]/75 p-4"
      onClick={() => setActiveDrawer('none')}
    >
      <div
        className="pm-panel max-w-3xl w-full max-h-[88dvh] overflow-hidden p-5 flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 flex-wrap shrink-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h3 className="font-display font-extrabold text-[1.4rem] text-[color:var(--cream)]">
              Tukar properti
            </h3>
            {partners.length > 0 && (
              <select
                value={selectedPartner?.id ?? ''}
                onChange={(e) => {
                  setTargetId(e.target.value);
                  setRequestTiles([]);
                }}
                className="min-h-[44px] px-3 rounded-xl border border-[var(--line)] bg-[rgba(6,17,36,0.72)] text-[color:var(--cream)] font-bold text-[length:var(--text-sm)]"
              >
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    dengan {p.name} ({formatRupiah(p.cash)})
                  </option>
                ))}
              </select>
            )}
          </div>
          <button
            type="button"
            onClick={() => setActiveDrawer('none')}
            className="min-h-[44px] px-3.5 rounded-xl bg-[rgba(6,17,36,0.72)] border border-[var(--line)] text-[color:var(--cream)] font-bold text-[length:var(--text-sm)] cursor-pointer"
          >
            Tutup
          </button>
        </div>

        {!canInitiate ? (
          <div className="py-8 text-center text-[length:var(--text-body)] text-[color:var(--muted)]">
            Tukar properti hanya bisa diajukan oleh pemain aktif pada gilirannya.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-h-0 flex-1 overflow-y-auto">
              {/* My Offer */}
              <div className="pm-surface p-3.5 space-y-3">
                <div className="font-display font-bold text-[length:var(--text-body)] text-[#7fd1c0]">
                  Tawaran {currentPlayer.name}
                </div>
                <div>
                  <label className="block text-[length:var(--text-sm)] text-[color:var(--muted)] mb-1">
                    Uang tunai (maks {formatRupiah(currentPlayer.cash)})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={currentPlayer.cash}
                    step={50}
                    value={offerCash}
                    onChange={(e) =>
                      setOfferCash(Math.max(0, Math.min(currentPlayer.cash, Number(e.target.value) || 0)))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[rgba(6,17,36,0.75)] border border-[var(--line)] text-[color:var(--cream)] font-bold tabular-nums"
                  />
                </div>
                <div className="space-y-2">
                  {myAllTiles.length === 0 ? (
                    <span className="text-[length:var(--text-sm)] text-[color:var(--muted)]">
                      Belum memiliki properti.
                    </span>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {myAllTiles.map((idx) => {
                        const tile = getTile(idx);
                        const prop = gameState.properties[idx];
                        const tradeable = isTileTradeable(gameState, currentPlayer.id, idx);
                        const active = offerTiles.includes(idx);
                        const swatch = tile.group ? GROUP_COLORS[tile.group] : '#5aa9d6';

                        if (!tradeable) {
                          const buildingWord = prop?.houses === 5 ? 'hotel' : 'rumah';
                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled
                              title={`${tile.shortName}: jual ${buildingWord} dulu untuk menukar`}
                              className="flex items-center gap-2 min-h-[44px] px-3 py-1.5 rounded-xl border border-dashed border-[var(--line)] bg-[rgba(6,17,36,0.32)] text-left text-[length:var(--text-sm)] text-[color:var(--muted)] opacity-75 cursor-not-allowed w-full"
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 opacity-60"
                                style={{ backgroundColor: swatch }}
                              />
                              <span className="leading-snug">
                                <b className="text-[color:var(--cream)]/80">{tile.shortName}:</b> jual{' '}
                                {buildingWord} dulu untuk menukar
                              </span>
                            </button>
                          );
                        }

                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => toggleTile(offerTiles, setOfferTiles, idx)}
                            className={`pm-transition flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border-2 text-[length:var(--text-sm)] font-bold cursor-pointer ${
                              active
                                ? 'border-[var(--kunyit)] bg-[var(--kunyit)]/18 text-[color:var(--cream)]'
                                : 'border-[var(--line)] bg-[rgba(6,17,36,0.5)] text-[color:var(--muted)]'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: swatch }}
                            />
                            {tile.shortName}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Partner Request */}
              <div className="pm-surface p-3.5 space-y-3">
                <div className="font-display font-bold text-[length:var(--text-body)] text-[color:var(--kunyit)]">
                  Permintaan dari {selectedPartner?.name ?? 'Lawan'}
                </div>
                <div>
                  <label className="block text-[length:var(--text-sm)] text-[color:var(--muted)] mb-1">
                    Uang tunai (maks {formatRupiah(selectedPartner?.cash ?? 0)})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={selectedPartner?.cash ?? 0}
                    step={50}
                    value={requestCash}
                    onChange={(e) =>
                      setRequestCash(
                        Math.max(0, Math.min(selectedPartner?.cash ?? 0, Number(e.target.value) || 0))
                      )
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[rgba(6,17,36,0.75)] border border-[var(--line)] text-[color:var(--cream)] font-bold tabular-nums"
                  />
                </div>
                <div className="space-y-2">
                  {partnerAllTiles.length === 0 ? (
                    <span className="text-[length:var(--text-sm)] text-[color:var(--muted)]">
                      Lawan belum memiliki properti.
                    </span>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {partnerAllTiles.map((idx) => {
                        const tile = getTile(idx);
                        const prop = gameState.properties[idx];
                        const tradeable = selectedPartner
                          ? isTileTradeable(gameState, selectedPartner.id, idx)
                          : false;
                        const active = requestTiles.includes(idx);
                        const swatch = tile.group ? GROUP_COLORS[tile.group] : '#5aa9d6';

                        if (!tradeable) {
                          const buildingWord = prop?.houses === 5 ? 'hotel' : 'rumah';
                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled
                              title={`${tile.shortName}: jual ${buildingWord} dulu untuk menukar`}
                              className="flex items-center gap-2 min-h-[44px] px-3 py-1.5 rounded-xl border border-dashed border-[var(--line)] bg-[rgba(6,17,36,0.32)] text-left text-[length:var(--text-sm)] text-[color:var(--muted)] opacity-75 cursor-not-allowed w-full"
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 opacity-60"
                                style={{ backgroundColor: swatch }}
                              />
                              <span className="leading-snug">
                                <b className="text-[color:var(--cream)]/80">{tile.shortName}:</b> jual{' '}
                                {buildingWord} dulu untuk menukar
                              </span>
                            </button>
                          );
                        }

                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => toggleTile(requestTiles, setRequestTiles, idx)}
                            className={`pm-transition flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border-2 text-[length:var(--text-sm)] font-bold cursor-pointer ${
                              active
                                ? 'border-[var(--kunyit)] bg-[var(--kunyit)]/18 text-[color:var(--cream)]'
                                : 'border-[var(--line)] bg-[rgba(6,17,36,0.5)] text-[color:var(--muted)]'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: swatch }}
                            />
                            {tile.shortName}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={
                !selectedPartner ||
                (offerCash === 0 &&
                  requestCash === 0 &&
                  offerTiles.length === 0 &&
                  requestTiles.length === 0)
              }
              onClick={handleSubmit}
              className="pm-cta-gold w-full rounded-2xl py-3.5 text-[1.15rem] disabled:opacity-45 cursor-pointer shrink-0"
            >
              Kirim Tawaran Tukar
            </button>
          </>
        )}
      </div>
    </div>
  );
}
