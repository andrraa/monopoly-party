import { GROUP_COLORS, formatRupiah, getTile } from '@shared/data/boardIndonesia';
import { useGameStore } from '../store/gameStore';
import { CharacterAvatar, CitySkylineSVG } from './PasarMalamArt';

export function AuctionModal() {
  const { mode, gameState, localPlayerId, dispatchIntent } = useGameStore();

  if (gameState.phase !== 'AUCTION' || !gameState.auction) return null;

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

  const minBid = Math.max(10, auction.currentBid + 10);
  const increments = [10, 50, 100];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040b18]/75 p-4">
      <div className="pm-postcard max-w-[420px] w-full overflow-hidden">
        <div className="h-[108px]">
          <CitySkylineSVG color={tile.group ? GROUP_COLORS[tile.group] : '#33415e'} />
        </div>

        <div className="p-5 space-y-4">
          <div>
            <div className="text-[length:var(--text-sm)] font-bold text-[color:var(--brick)]">
              Lelang terbuka
            </div>
            <h3 className="font-display font-extrabold text-[1.55rem] text-[color:var(--ink)] leading-tight">
              {tile.name}
            </h3>
            <p className="text-[length:var(--text-sm)] text-[color:var(--ink-soft)] tabular-nums">
              Harga normal: {formatRupiah(tile.price ?? 0)}
            </p>
          </div>

          <div className="flex items-center justify-between py-2.5 border-y-2 border-dashed border-[#e3cf9f]">
            <span className="text-[length:var(--text-sm)] font-semibold text-[color:var(--ink-soft)]">
              Penawaran tertinggi
            </span>
            <div className="text-right">
              <div className="font-display font-extrabold text-[1.35rem] text-[color:var(--ink)] tabular-nums">
                {auction.currentBid > 0 ? formatRupiah(auction.currentBid) : 'Belum ada'}
              </div>
              {highestBidder && (
                <div className="text-[length:var(--text-sm)] text-[color:var(--ink-soft)]">
                  oleh {highestBidder.name}
                </div>
              )}
            </div>
          </div>

          {activeBidder && (
            <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#f3e6ca]">
              <div
                className="w-11 h-11 rounded-xl bg-[var(--cream)] overflow-hidden p-0.5 shrink-0"
                style={{ border: `3px solid ${activeBidder.color}` }}
              >
                <CharacterAvatar pawnId={activeBidder.pawn} />
              </div>
              <div className="min-w-0">
                <div className="text-[length:var(--text-sm)] text-[color:var(--ink-soft)]">Giliran menawar</div>
                <div className="font-display font-bold text-[length:var(--text-body)] text-[color:var(--ink)] truncate tabular-nums">
                  {activeBidder.name} ({formatRupiah(activeBidder.cash)})
                </div>
              </div>
            </div>
          )}

          {canBid && activeBidder ? (
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-2">
                {increments.map((inc) => {
                  const targetAmt = auction.currentBid === 0 ? inc : auction.currentBid + inc;
                  const affordable = activeBidder.cash >= targetAmt && targetAmt >= minBid;
                  return (
                    <button
                      key={inc}
                      type="button"
                      disabled={!affordable}
                      onClick={() =>
                        dispatchIntent({ type: 'PLACE_BID', amount: targetAmt }, activeBidder.id)
                      }
                      className="pm-cta-daun rounded-xl py-2.5 text-[length:var(--text-body)] tabular-nums disabled:opacity-40 cursor-pointer"
                    >
                      {formatRupiah(targetAmt)}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => dispatchIntent({ type: 'PASS_AUCTION' }, activeBidder.id)}
                className="pm-cta-brick w-full rounded-xl py-2.5 text-[length:var(--text-body)] cursor-pointer"
              >
                Mundur dari lelang
              </button>
            </div>
          ) : (
            <p className="text-center text-[length:var(--text-sm)] font-bold text-[color:var(--ink-soft)] py-2">
              Menunggu keputusan penawaran {activeBidder?.name}...
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
