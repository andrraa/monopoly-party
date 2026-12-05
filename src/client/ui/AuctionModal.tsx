import { GROUP_COLORS, formatRupiah, getTile } from '@shared/data/boardIndonesia';
import { useGameStore } from '../store/gameStore';

export function AuctionModal() {
  const { mode, gameState, localPlayerId, diceAnimating, pawnAnimating, dispatchIntent } = useGameStore();

  if (diceAnimating || pawnAnimating || gameState.phase !== 'AUCTION' || !gameState.auction) {
    return null;
  }

  const auction = gameState.auction;
  const tile = getTile(auction.tileIndex);
  const activeBidder = gameState.players.find((p) => p.id === auction.activeBidderId);
  const highestBidder = auction.highestBidderId
    ? gameState.players.find((p) => p.id === auction.highestBidderId)
    : null;

  const canBid =
    Boolean(activeBidder) &&
    !activeBidder!.isBot &&
    (mode !== 'online' || (Boolean(localPlayerId) && activeBidder!.id === localPlayerId));

  const minBid = auction.currentBid === 0 ? 10 : auction.currentBid + 10;
  const increments = [10, 50, 100];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/45 p-3">
      <div className="chubby-card rounded-3xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-3.5 sm:p-4 grid grid-cols-12 gap-3 text-slate-800">
        {/* Left: Auctioned Tile Info */}
        <div className="col-span-5 flex flex-col justify-between rounded-2xl bg-white border-2 border-amber-200 overflow-hidden">
          <div
            className="px-3 py-2 text-white"
            style={{ backgroundColor: tile.group ? GROUP_COLORS[tile.group] : '#475569' }}
          >
            <div className="text-[10px] font-extrabold uppercase">LELANG WAJIB</div>
            <div className="font-display font-bold text-base">{tile.name}</div>
          </div>
          <div className="p-3 space-y-1 text-xs font-bold">
            <div className="text-slate-500">Harga Normal: {formatRupiah(tile.price ?? 0)}</div>
            <div className="pt-1">
              <div className="text-[11px] text-slate-500">Penawaran Tertinggi:</div>
              <div className="font-display text-2xl font-bold text-emerald-600">
                {auction.currentBid > 0 ? formatRupiah(auction.currentBid) : 'Belum ada'}
              </div>
              {highestBidder && (
                <div className="text-xs font-extrabold text-slate-700">
                  oleh {highestBidder.name}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Bidding Controls */}
        <div className="col-span-7 flex flex-col justify-between">
          <div>
            <div className="text-xs font-extrabold text-slate-500 uppercase">
              Giliran Menawar
            </div>
            <div className="mt-1 flex items-center gap-2">
              <span
                className="w-3.5 h-3.5 rounded-full"
                style={{ backgroundColor: activeBidder?.color }}
              />
              <span className="font-display font-bold text-base text-slate-900">
                {activeBidder?.name}
              </span>
              <span className="text-xs font-extrabold text-emerald-700">
                ({formatRupiah(activeBidder?.cash ?? 0)})
              </span>
            </div>
          </div>

          {canBid && activeBidder ? (
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-1.5">
                {increments.map((inc) => {
                  const targetAmt = auction.currentBid === 0 ? inc : auction.currentBid + inc;
                  const affordable = (activeBidder?.cash ?? 0) >= targetAmt && targetAmt >= minBid;
                  return (
                    <button
                      key={inc}
                      type="button"
                      disabled={!affordable}
                      onClick={() =>
                        dispatchIntent({ type: 'PLACE_BID', amount: targetAmt }, activeBidder.id)
                      }
                      className="chubby-btn py-2.5 px-2 rounded-xl bg-emerald-500 text-white font-display font-bold text-xs border-b-4 border-emerald-700 disabled:opacity-40 cursor-pointer"
                    >
                      {formatRupiah(targetAmt)}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => dispatchIntent({ type: 'PASS_AUCTION' }, activeBidder.id)}
                className="chubby-btn w-full py-2 px-4 rounded-xl bg-rose-500 text-white font-display font-bold text-xs border-b-4 border-rose-700 cursor-pointer"
              >
                Lewat / Mundur
              </button>
            </div>
          ) : (
            <div className="p-3 rounded-2xl bg-slate-100 text-center text-xs font-bold text-slate-600">
              Menunggu keputusan penawaran {activeBidder?.name}...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
