import { useEffect, useState } from 'react';
import { formatRupiah, getTile } from '@shared/data/boardIndonesia';
import { getPlayerProperties, isTileTradeable } from '@shared/engine/rules';
import { useGameStore } from '../store/gameStore';

export function TradeModal() {
  const { mode, gameState, localPlayerId, activeDrawer, setActiveDrawer, dispatchIntent } =
    useGameStore();

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const [targetId, setTargetId] = useState<string>('');
  const [offerCash, setOfferCash] = useState(0);
  const [requestCash, setRequestCash] = useState(0);
  const [offerTiles, setOfferTiles] = useState<number[]>([]);
  const [requestTiles, setRequestTiles] = useState<number[]>([]);

  useEffect(() => {
    if (activeDrawer === 'trade') {
      setTargetId('');
      setOfferCash(0);
      setRequestCash(0);
      setOfferTiles([]);
      setRequestTiles([]);
    }
  }, [activeDrawer, currentPlayer?.id]);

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
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-3">
        <div className="chubby-card rounded-3xl max-w-xl w-full max-h-[90dvh] overflow-y-auto p-3.5 sm:p-4 grid grid-cols-12 gap-3 text-slate-800">
          <div className="col-span-6 p-2.5 rounded-2xl bg-emerald-50 border-2 border-emerald-200">
            <div className="font-display font-bold text-xs text-emerald-800">
              {fromP.name} Memberikan:
            </div>
            <div className="text-sm font-extrabold text-emerald-700 mt-1">
              {formatRupiah(tr.offerCash)}
            </div>
            <div className="text-xs font-bold text-slate-700 mt-1 space-y-0.5">
              {tr.offerTiles.map((idx) => (
                <div key={idx}>• {getTile(idx).name}</div>
              ))}
              {tr.offerJailCards > 0 && <div>• {tr.offerJailCards}× Kartu Bebas Penjara</div>}
            </div>
          </div>

          <div className="col-span-6 p-2.5 rounded-2xl bg-amber-50 border-2 border-amber-200 flex flex-col justify-between">
            <div>
              <div className="font-display font-bold text-xs text-amber-800">
                {fromP.name} Meminta dari {toP.name}:
              </div>
              <div className="text-sm font-extrabold text-amber-700 mt-1">
                {formatRupiah(tr.requestCash)}
              </div>
              <div className="text-xs font-bold text-slate-700 mt-1 space-y-0.5">
                {tr.requestTiles.map((idx) => (
                  <div key={idx}>• {getTile(idx).name}</div>
                ))}
                {tr.requestJailCards > 0 && <div>• {tr.requestJailCards}× Kartu Bebas Penjara</div>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-3">
              <button
                type="button"
                onClick={() => dispatchIntent({ type: 'ACCEPT_TRADE' }, toP.id)}
                className="chubby-btn py-2 rounded-xl bg-emerald-500 text-white font-display font-bold text-xs border-b-4 border-emerald-700 cursor-pointer"
              >
                Terima
              </button>
              <button
                type="button"
                onClick={() => dispatchIntent({ type: 'REJECT_TRADE' }, toP.id)}
                className="chubby-btn py-2 rounded-xl bg-rose-500 text-white font-display font-bold text-xs border-b-4 border-rose-700 cursor-pointer"
              >
                Tolak
              </button>
            </div>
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

  const myTiles = getPlayerProperties(gameState, currentPlayer.id).filter((idx) =>
    isTileTradeable(gameState, currentPlayer.id, idx)
  );
  const partnerTiles = selectedPartner
    ? getPlayerProperties(gameState, selectedPartner.id).filter((idx) =>
        isTileTradeable(gameState, selectedPartner.id, idx)
      )
    : [];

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
    setActiveDrawer('none');
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 safe-hud"
      onClick={() => setActiveDrawer('none')}
    >
      <div
        className="chubby-card rounded-3xl max-w-3xl w-full max-h-full overflow-hidden p-3 sm:p-4 flex flex-col gap-2 text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-lg font-bold">Trade Properti</h3>
            {partners.length > 0 && (
              <select
                value={selectedPartner?.id ?? ''}
                onChange={(e) => {
                  setTargetId(e.target.value);
                  setRequestTiles([]);
                }}
                className="px-2.5 py-1 rounded-xl border-2 border-amber-300 bg-white font-bold text-xs"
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
            className="px-3 py-1 rounded-xl bg-slate-700 text-white font-display font-bold text-xs cursor-pointer"
          >
            Tutup ✕
          </button>
        </div>

        {!canInitiate ? (
          <div className="py-8 text-center text-sm font-bold text-slate-500">
            Trade hanya bisa diajukan oleh pemain aktif pada gilirannya (setelah beli/lelang selesai).
          </div>
        ) : (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y pr-1">
              <div className="grid grid-cols-2 gap-3 items-start">
              {/* Left: Your Offer */}
              <div className="p-2.5 rounded-2xl bg-white border-2 border-emerald-200 space-y-2">
                <div className="font-display font-bold text-xs text-emerald-700">
                  Penawaran {currentPlayer.name}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold">Kas (K):</span>
                  <input
                    type="number"
                    min={0}
                    max={currentPlayer.cash}
                    step={10}
                    value={offerCash}
                    onChange={(e) => setOfferCash(Math.max(0, Number(e.target.value)))}
                    className="w-24 px-2 py-1 rounded-lg border border-slate-300 text-xs font-extrabold"
                  />
                </div>
                <div className="flex flex-wrap gap-1">
                  {myTiles.map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleTile(offerTiles, setOfferTiles, idx)}
                      className={`px-2.5 py-2 min-h-[34px] rounded-lg text-xs font-bold border cursor-pointer ${
                        offerTiles.includes(idx)
                          ? 'bg-emerald-500 text-white border-emerald-700'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {getTile(idx).shortName}
                    </button>
                  ))}
                  {myTiles.length === 0 && (
                    <span className="text-[11px] text-slate-400">Tidak ada properti bebas bangunan</span>
                  )}
                </div>
              </div>

              {/* Right: Partner Request */}
              <div className="p-2.5 rounded-2xl bg-white border-2 border-amber-200 space-y-2">
                <div className="font-display font-bold text-xs text-amber-700">
                  Permintaan dari {selectedPartner?.name}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold">Kas (K):</span>
                  <input
                    type="number"
                    min={0}
                    max={selectedPartner?.cash ?? 0}
                    step={10}
                    value={requestCash}
                    onChange={(e) => setRequestCash(Math.max(0, Number(e.target.value)))}
                    className="w-24 px-2 py-1 rounded-lg border border-slate-300 text-xs font-extrabold"
                  />
                </div>
                <div className="flex flex-wrap gap-1">
                  {partnerTiles.map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleTile(requestTiles, setRequestTiles, idx)}
                      className={`px-2.5 py-2 min-h-[34px] rounded-lg text-xs font-bold border cursor-pointer ${
                        requestTiles.includes(idx)
                          ? 'bg-amber-500 text-white border-amber-700'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {getTile(idx).shortName}
                    </button>
                  ))}
                  {partnerTiles.length === 0 && (
                    <span className="text-[11px] text-slate-400">Tidak ada properti bebas bangunan</span>
                  )}
                </div>
              </div>
            </div>
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              className="chubby-btn py-2.5 px-5 rounded-2xl bg-emerald-500 text-white font-display font-bold text-sm border-b-4 border-emerald-700 cursor-pointer"
            >
              Kirim Penawaran Trade
            </button>
          </>
        )}
      </div>
    </div>
  );
}
