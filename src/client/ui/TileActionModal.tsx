import { GROUP_COLORS, GROUP_LABELS, formatRupiah, getTile } from '@shared/data/boardIndonesia';
import { canBuildHouse, getMortgageValue } from '@shared/engine/rules';
import { useGameStore } from '../store/gameStore';

export function TileActionModal() {
  const {
    mode,
    gameState,
    localPlayerId,
    inspectedTile,
    diceAnimating,
    pawnAnimating,
    setInspectedTile,
    setActiveDrawer,
    dispatchIntent,
  } = useGameStore();

  const isBusyAnimating = diceAnimating || pawnAnimating;
  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const canControlCurrent =
    !isBusyAnimating &&
    Boolean(currentPlayer) &&
    !currentPlayer.isBot &&
    (mode !== 'online' || (Boolean(localPlayerId) && currentPlayer.id === localPlayerId));

  // 1. Debt Resolution Banner/Modal
  if (!isBusyAnimating && gameState.phase === 'DEBT_RESOLUTION' && gameState.pendingDebt) {
    const debt = gameState.pendingDebt;
    const debtor = gameState.players.find((p) => p.id === debt.debtorId);
    const canAct =
      Boolean(debtor) &&
      !debtor!.isBot &&
      (mode !== 'online' || (Boolean(localPlayerId) && debtor!.id === localPlayerId));

    if (!canAct || !debtor) return null;

    const enough = debtor.cash >= debt.amount;
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/45 p-3">
        <div className="chubby-card rounded-3xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-3.5 sm:p-4 grid grid-cols-12 gap-3 text-slate-800">
          <div className="col-span-7 flex flex-col justify-center">
            <span className="text-xs font-extrabold text-rose-600 uppercase">
              Tagihan Harus Dilunasi
            </span>
            <h3 className="font-display text-xl font-bold text-slate-900 mt-0.5">
              {debt.reason}
            </h3>
            <p className="text-sm font-bold text-slate-600 mt-1">
              Total Utang: <span className="text-rose-600">{formatRupiah(debt.amount)}</span> • Kas Kamu:{' '}
              <span className="text-emerald-700">{formatRupiah(debtor.cash)}</span>
            </p>
            <p className="text-xs font-semibold text-slate-500 mt-1">
              Jual bangunan atau gadaikan properti untuk menambah uang tunai.
            </p>
          </div>
          <div className="col-span-5 flex flex-col justify-center gap-2">
            <button
              type="button"
              disabled={!enough}
              onClick={() => dispatchIntent({ type: 'PAY_DEBT' }, debtor.id)}
              className="chubby-btn py-2.5 px-3 rounded-2xl bg-emerald-500 text-white font-display font-bold text-sm border-b-4 border-emerald-700 disabled:opacity-45 cursor-pointer"
            >
              Lunasi {formatRupiah(debt.amount)}
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer('properties')}
              className="chubby-btn py-2 px-3 rounded-2xl bg-amber-400 text-amber-950 font-display font-bold text-xs border-b-4 border-amber-600 cursor-pointer"
            >
              Kelola &amp; Gadai Aset
            </button>
            <button
              type="button"
              onClick={() => dispatchIntent({ type: 'DECLARE_BANKRUPTCY' }, debtor.id)}
              className="chubby-btn py-2 px-3 rounded-2xl bg-rose-500 text-white font-display font-bold text-xs border-b-4 border-rose-700 cursor-pointer"
            >
              Menyerah (Bangkrut)
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Drawn Card Reveal
  if (gameState.lastCard && canControlCurrent) {
    const card = gameState.lastCard;
    const isChance = card.deck === 'chance';
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/40 p-3">
        <div className="chubby-card rounded-3xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-4 flex flex-col items-center text-center gap-2.5">
          <span
            className={`px-3 py-1 rounded-full font-display font-bold text-xs text-white ${
              isChance ? 'bg-orange-500' : 'bg-sky-500'
            }`}
          >
            {isChance ? 'KARTU KEJUTAN' : 'DANA NUSANTARA'}
          </span>
          <h3 className="font-display text-xl font-bold text-slate-900">{card.title}</h3>
          <p className="text-sm font-bold text-slate-600">{card.description}</p>
          <button
            type="button"
            onClick={() => dispatchIntent({ type: 'DISMISS_CARD' })}
            className="chubby-btn mt-1 py-2.5 px-8 rounded-2xl bg-emerald-500 text-white font-display font-bold text-sm border-b-4 border-emerald-700 cursor-pointer"
          >
            Oke!
          </button>
        </div>
      </div>
    );
  }

  // 3. Pending Buy/Upgrade Property OR Tile Inspection
  const activeTileAction =
    canControlCurrent &&
    gameState.phase === 'TILE_ACTION' &&
    gameState.pendingTileAction &&
    gameState.pendingTileAction.playerId === currentPlayer?.id
      ? gameState.pendingTileAction
      : null;

  const targetTileIndex = activeTileAction?.tileIndex ?? inspectedTile;
  if (targetTileIndex === null) return null;

  const tile = getTile(targetTileIndex);
  const prop = gameState.properties[targetTileIndex];
  const owner = prop?.ownerId
    ? gameState.players.find((p) => p.id === prop.ownerId)
    : null;
  const headerColor = tile.group ? GROUP_COLORS[tile.group] : '#0EA5E9';
  const isBuyPrompt =
    activeTileAction?.kind === 'BUY_OR_AUCTION' && activeTileAction.tileIndex === targetTileIndex;
  const isUpgradePrompt =
    activeTileAction?.kind === 'UPGRADE_PROPERTY' && activeTileAction.tileIndex === targetTileIndex;
  const isActionPrompt = isBuyPrompt || isUpgradePrompt;

  const currentHouses = prop?.houses ?? 0;
  const nextHouses = Math.min(5, currentHouses + 1);
  const nextUpgradeLabel = nextHouses === 5 ? 'Hotel' : `Rumah ke-${nextHouses}`;
  const upgradeCheck =
    isUpgradePrompt && currentPlayer
      ? canBuildHouse(gameState, currentPlayer.id, tile.index)
      : { ok: false };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/40 p-3"
      onClick={() => {
        if (!isActionPrompt) setInspectedTile(null);
      }}
    >
      <div
        className="chubby-card rounded-3xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-3.5 grid grid-cols-12 gap-3 text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left: Property Deed Card */}
        <div className="col-span-6 rounded-2xl bg-white border-2 border-slate-200 overflow-hidden flex flex-col">
          <div className="px-3 py-2 text-white" style={{ backgroundColor: headerColor }}>
            <div className="text-[10px] font-extrabold uppercase opacity-90">
              {tile.group ? GROUP_LABELS[tile.group] : tile.type.toUpperCase()}
            </div>
            <div className="font-display font-bold text-base leading-tight">{tile.name}</div>
          </div>

          <div className="p-2.5 text-xs font-bold space-y-1 flex-1">
            {tile.price && (
              <div className="flex justify-between">
                <span className="text-slate-500">Harga Beli</span>
                <span className="text-slate-900">{formatRupiah(tile.price)}</span>
              </div>
            )}
            {tile.rent && (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-500">Sewa Dasar</span>
                  <span>{formatRupiah(tile.rent[0])}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">1 / 2 / 3 Rumah</span>
                  <span>
                    {tile.rent[1]}K / {tile.rent[2]}K / {tile.rent[3]}K
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">4 Rumah / Hotel</span>
                  <span>
                    {tile.rent[4]}K / {tile.rent[5]}K
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Biaya Bangun</span>
                  <span>{formatRupiah(tile.houseCost ?? 0)}</span>
                </div>
              </>
            )}
            {tile.type === 'transport' && (
              <div className="text-slate-600">
                Sewa: 25K (1) • 50K (2) • 100K (3) • 200K (4)
              </div>
            )}
            {tile.type === 'utility' && (
              <div className="text-slate-600">
                Sewa: 4× dadu (1 util) atau 10× dadu (2 util)
              </div>
            )}
            {tile.price && (
              <div className="flex justify-between pt-1 border-t border-slate-100">
                <span className="text-slate-500">Nilai Gadai</span>
                <span>{formatRupiah(getMortgageValue(tile.index))}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Actions / Owner Status */}
        <div className="col-span-6 flex flex-col justify-between">
          <div>
            <div className="text-[11px] font-extrabold text-slate-500 uppercase">
              Status Kepemilikan
            </div>
            {owner ? (
              <div className="mt-1 flex items-center gap-2 p-2 rounded-xl bg-white border border-slate-200">
                <span
                  className="w-3.5 h-3.5 rounded-full"
                  style={{ backgroundColor: owner.color }}
                />
                <span className="font-display font-bold text-sm">{owner.name}</span>
                {prop?.mortgaged && (
                  <span className="px-1.5 py-0.5 rounded bg-slate-200 text-[10px] font-extrabold">
                    DIGADAI
                  </span>
                )}
              </div>
            ) : (
              <div className="mt-1 p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-xs">
                {tile.price ? 'Tersedia untuk dibeli!' : tile.subtitle ?? 'Petak Spesial'}
              </div>
            )}
          </div>

          {isBuyPrompt ? (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => dispatchIntent({ type: 'BUY_PROPERTY' })}
                className="chubby-btn py-2.5 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-bold text-sm border-b-4 border-emerald-700 cursor-pointer"
              >
                Beli {formatRupiah(tile.price ?? 0)}
              </button>
              <button
                type="button"
                onClick={() => dispatchIntent({ type: 'DECLINE_PROPERTY' })}
                className="chubby-btn py-2 px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-display font-bold text-xs border-b-4 border-amber-600 cursor-pointer"
              >
                Lelang Saja
              </button>
            </div>
          ) : isUpgradePrompt ? (
            <div className="flex flex-col gap-2">
              <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-950">
                <div>
                  Bangunan saat ini:{' '}
                  <span className="font-extrabold">
                    {currentHouses === 5
                      ? 'Hotel'
                      : currentHouses > 0
                      ? `${currentHouses} Rumah`
                      : 'Tanah'}
                  </span>
                </div>
                {tile.rent && (
                  <div className="text-[11px] text-emerald-700 mt-0.5">
                    Sewa naik: {formatRupiah(tile.rent[currentHouses])} →{' '}
                    {formatRupiah(tile.rent[nextHouses])}
                  </div>
                )}
              </div>
              <button
                type="button"
                disabled={!upgradeCheck.ok}
                onClick={() => dispatchIntent({ type: 'BUILD_HOUSE', tileIndex: tile.index })}
                className="chubby-btn py-2.5 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-bold text-sm border-b-4 border-emerald-700 disabled:opacity-45 cursor-pointer"
              >
                Bangun {nextUpgradeLabel} ({formatRupiah(tile.houseCost ?? 0)})
              </button>
              <button
                type="button"
                onClick={() => dispatchIntent({ type: 'SKIP_UPGRADE' })}
                className="chubby-btn py-2 px-4 rounded-2xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-display font-bold text-xs border-b-4 border-slate-400 cursor-pointer"
              >
                Selesai / Lewati
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setInspectedTile(null)}
              className="chubby-btn py-2.5 px-4 rounded-2xl bg-slate-700 text-white font-display font-bold text-sm border-b-4 border-slate-900 cursor-pointer"
            >
              Tutup
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
