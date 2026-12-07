import { useEffect, useState } from 'react';
import { GROUP_COLORS, GROUP_LABELS, formatRupiah, getTile } from '@shared/data/boardIndonesia';
import {
  canTakeoverProperty,
  getAllowedUpgradeTargets,
  getMaxRegularHousesForPlayer,
  getMortgageValue,
  getTakeoverCost,
  isLandmark,
} from '@shared/engine/rules';
import { useGameStore } from '../store/gameStore';

function formatBuildingTier(houses: number): string {
  if (houses >= 5) return 'Landmark';
  if (houses === 0) return 'Tanah';
  return `${houses} Rumah`;
}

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

  const activeTileAction =
    canControlCurrent &&
    gameState.phase === 'TILE_ACTION' &&
    gameState.pendingTileAction &&
    gameState.pendingTileAction.playerId === currentPlayer?.id
      ? gameState.pendingTileAction
      : null;

  const [selectedBuyHouses, setSelectedBuyHouses] = useState(0);
  const [selectedUpgradeTarget, setSelectedUpgradeTarget] = useState<number>(1);

  useEffect(() => {
    if (!activeTileAction || !currentPlayer) return;
    if (activeTileAction.kind === 'BUY_OR_AUCTION') {
      setSelectedBuyHouses(0);
    } else if (activeTileAction.kind === 'UPGRADE_PROPERTY') {
      const targets = getAllowedUpgradeTargets(
        gameState,
        currentPlayer.id,
        activeTileAction.tileIndex
      );
      setSelectedUpgradeTarget(targets[0] ?? 1);
    }
  }, [activeTileAction?.kind, activeTileAction?.tileIndex, activeTileAction?.playerId]);

  // 1. Debt Resolution Modal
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
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/45 safe-hud">
        <div className="chubby-card rounded-3xl max-w-lg w-full max-h-full overflow-y-auto p-3.5 sm:p-4 grid grid-cols-12 gap-3 text-slate-800">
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
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/40 safe-hud">
        <div className="chubby-card rounded-3xl max-w-md w-full max-h-full overflow-y-auto p-4 flex flex-col items-center text-center gap-2.5">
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

  // 3. Pending Buy / Upgrade / Takeover OR Tile Inspection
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
  const isTakeoverPrompt =
    activeTileAction?.kind === 'TAKEOVER_PROPERTY' && activeTileAction.tileIndex === targetTileIndex;
  const isActionPrompt = isBuyPrompt || isUpgradePrompt || isTakeoverPrompt;

  const currentHouses = prop?.houses ?? 0;
  const tileIsLandmark = isLandmark(prop);

  // LGR Buy tier options
  const maxBuyHouses = currentPlayer ? getMaxRegularHousesForPlayer(currentPlayer) : 2;
  const buyTotalCost =
    (tile.price ?? 0) + (tile.type === 'property' ? selectedBuyHouses * (tile.houseCost ?? 0) : 0);
  const canAffordBuy = Boolean(
    currentPlayer &&
      currentPlayer.cash >= buyTotalCost &&
      selectedBuyHouses <= maxBuyHouses &&
      selectedBuyHouses <= gameState.housesRemaining
  );

  // LGR Upgrade / Landmark options
  const upgradeTargets =
    isUpgradePrompt && currentPlayer
      ? getAllowedUpgradeTargets(gameState, currentPlayer.id, tile.index)
      : [];
  const effectiveUpgradeTarget = upgradeTargets.includes(selectedUpgradeTarget)
    ? selectedUpgradeTarget
    : upgradeTargets[0] ?? 1;
  const isLandmarkUpgrade = effectiveUpgradeTarget === 5;
  const upgradeCost = isLandmarkUpgrade
    ? tile.houseCost ?? 0
    : Math.max(0, effectiveUpgradeTarget - currentHouses) * (tile.houseCost ?? 0);

  // LGR Takeover info
  const takeoverCheck =
    isTakeoverPrompt && currentPlayer
      ? canTakeoverProperty(gameState, currentPlayer.id, tile.index)
      : { ok: false, cost: getTakeoverCost(gameState, tile.index) };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/40 safe-hud"
      onClick={() => {
        if (!isActionPrompt) setInspectedTile(null);
      }}
    >
      <div
        className="chubby-card rounded-3xl max-w-xl w-full max-h-full overflow-y-auto p-3.5 grid grid-cols-12 gap-3 text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left: Property Deed Card */}
        <div className="col-span-5 sm:col-span-6 rounded-2xl bg-white border-2 border-slate-200 overflow-hidden flex flex-col">
          <div className="px-3 py-2 text-white" style={{ backgroundColor: headerColor }}>
            <div className="flex items-center justify-between gap-1">
              <div className="text-[10px] font-extrabold uppercase opacity-90 truncate">
                {tile.group ? GROUP_LABELS[tile.group] : tile.type.toUpperCase()}
              </div>
              {tileIsLandmark && (
                <span className="px-1.5 py-0.5 rounded bg-amber-300 text-amber-950 text-[9px] font-extrabold shrink-0">
                  LANDMARK
                </span>
              )}
            </div>
            <div className="font-display font-bold text-base leading-tight">{tile.name}</div>
          </div>

          <div className="p-2.5 text-xs font-bold space-y-1 flex-1">
            {tile.price && (
              <div className="flex justify-between">
                <span className="text-slate-500">Harga Tanah</span>
                <span className="text-slate-900">{formatRupiah(tile.price)}</span>
              </div>
            )}
            {tile.rent && (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-500">Sewa Tanah</span>
                  <span>{formatRupiah(tile.rent[0])}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">1 / 2 / 3 Rumah</span>
                  <span>
                    {tile.rent[1]}K / {tile.rent[2]}K / {tile.rent[3]}K
                  </span>
                </div>
                <div className="flex justify-between text-amber-700">
                  <span>Landmark</span>
                  <span>{formatRupiah(tile.rent[5])}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Biaya Bangun</span>
                  <span>{formatRupiah(tile.houseCost ?? 0)}/tingkat</span>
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
        <div className="col-span-7 sm:col-span-6 flex flex-col justify-between gap-2">
          <div>
            <div className="text-[11px] font-extrabold text-slate-500 uppercase">
              {isBuyPrompt
                ? 'Beli Kota (Let\'s Get Rich)'
                : isUpgradePrompt
                ? isLandmarkUpgrade
                  ? 'Bangun Landmark!'
                  : 'Upgrade Bangunan'
                : isTakeoverPrompt
                ? 'Ambil Alih Kota Lawan!'
                : 'Status Kepemilikan'}
            </div>

            {owner ? (
              <div className="mt-1 p-2 rounded-xl bg-white border border-slate-200 space-y-1">
                <div className="flex items-center gap-2">
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0"
                    style={{ backgroundColor: owner.color }}
                  />
                  <span className="font-display font-bold text-sm truncate">{owner.name}</span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-extrabold">
                    {formatBuildingTier(currentHouses)}
                  </span>
                  {prop?.mortgaged && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-200 text-[10px] font-extrabold">
                      DIGADAI
                    </span>
                  )}
                </div>
                {tileIsLandmark && (
                  <div className="text-[11px] font-extrabold text-amber-700">
                    Kebal Ambil Alih (Landmark Permanen)
                  </div>
                )}
                {!tileIsLandmark && !prop?.mortgaged && tile.type === 'property' && !isUpgradePrompt && (
                  <div className="text-[11px] font-bold text-slate-500">
                    Biaya Ambil Alih: {formatRupiah(getTakeoverCost(gameState, tile.index))}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-1 p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-xs">
                {tile.price ? 'Tersedia untuk dibeli!' : tile.subtitle ?? 'Petak Spesial'}
              </div>
            )}
          </div>

          {isBuyPrompt && currentPlayer ? (
            <div className="flex flex-col gap-2">
              {tile.type === 'property' && tile.houseCost && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-extrabold text-slate-500">
                    <span>PILIH BANGUNAN AWAL</span>
                    <span className="text-sky-700">
                      {(currentPlayer.laps ?? 0) === 0
                        ? 'Putaran 1: maks 2 Rumah'
                        : 'Sudah lewat MULAI: maks 3 Rumah'}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {[0, 1, 2, 3].map((h) => {
                      const lockedByLap = h > maxBuyHouses;
                      const cost = (tile.price ?? 0) + h * tile.houseCost!;
                      const disabled =
                        lockedByLap ||
                        h > gameState.housesRemaining ||
                        currentPlayer.cash < cost;
                      const selected = selectedBuyHouses === h;
                      return (
                        <button
                          key={h}
                          type="button"
                          disabled={disabled}
                          onClick={() => setSelectedBuyHouses(h)}
                          className={`py-1.5 px-1 rounded-xl border-2 text-center transition-all cursor-pointer disabled:opacity-35 ${
                            selected
                              ? 'bg-emerald-500 text-white border-emerald-700 shadow-sm'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                          }`}
                        >
                          <div className="font-display font-bold text-[11px] leading-tight">
                            {h === 0 ? 'Tanah' : `${h} Rmh`}
                          </div>
                          <div className={`text-[9px] font-extrabold ${selected ? 'text-emerald-50' : 'text-slate-500'}`}>
                            {lockedByLap ? '🔒 Lap 2' : `${cost}K`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {tile.rent && (
                    <div className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                      Sewa aktif: {formatRupiah(tile.rent[selectedBuyHouses])}
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={!canAffordBuy}
                onClick={() =>
                  dispatchIntent({
                    type: 'BUY_PROPERTY',
                    houses: tile.type === 'property' ? selectedBuyHouses : 0,
                  })
                }
                className="chubby-btn py-2.5 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-bold text-sm border-b-4 border-emerald-700 disabled:opacity-45 cursor-pointer"
              >
                Beli {tile.type === 'property' ? formatBuildingTier(selectedBuyHouses) : ''} •{' '}
                {formatRupiah(buyTotalCost)}
              </button>
              <button
                type="button"
                onClick={() => dispatchIntent({ type: 'DECLINE_PROPERTY' })}
                className="chubby-btn py-2 px-4 rounded-2xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-display font-bold text-xs border-b-4 border-slate-400 cursor-pointer"
              >
                Lewati
              </button>
            </div>
          ) : isUpgradePrompt && currentPlayer ? (
            <div className="flex flex-col gap-2">
              {isLandmarkUpgrade ? (
                <div className="p-2.5 rounded-2xl bg-amber-50 border-2 border-amber-300 text-xs font-bold text-amber-950 space-y-0.5">
                  <div className="font-display text-sm font-bold text-amber-800">
                    Siap Bangun LANDMARK!
                  </div>
                  <div>Kota dengan Landmark kebal dari Ambil Alih lawan.</div>
                  {tile.rent && (
                    <div className="text-emerald-700">
                      Sewa naik: {formatRupiah(tile.rent[3])} → {formatRupiah(tile.rent[5])}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-extrabold text-slate-500 uppercase">
                    Pilih Target Upgrade
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {upgradeTargets.map((target) => {
                      const cost = (target - currentHouses) * (tile.houseCost ?? 0);
                      const selected = effectiveUpgradeTarget === target;
                      return (
                        <button
                          key={target}
                          type="button"
                          onClick={() => setSelectedUpgradeTarget(target)}
                          className={`py-1.5 px-2 rounded-xl border-2 text-center cursor-pointer ${
                            selected
                              ? 'bg-emerald-500 text-white border-emerald-700'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          <div className="font-display font-bold text-xs">{target} Rumah</div>
                          <div className={`text-[10px] font-extrabold ${selected ? 'text-emerald-50' : 'text-slate-500'}`}>
                            +{cost}K
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {tile.rent && (
                    <div className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                      Sewa naik: {formatRupiah(tile.rent[currentHouses])} →{' '}
                      {formatRupiah(tile.rent[effectiveUpgradeTarget])}
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={upgradeTargets.length === 0}
                onClick={() =>
                  dispatchIntent({
                    type: 'BUILD_HOUSE',
                    tileIndex: tile.index,
                    targetHouses: effectiveUpgradeTarget,
                  })
                }
                className={`chubby-btn py-2.5 px-4 rounded-2xl text-white font-display font-bold text-sm border-b-4 disabled:opacity-45 cursor-pointer ${
                  isLandmarkUpgrade
                    ? 'bg-amber-500 hover:bg-amber-400 border-amber-700'
                    : 'bg-emerald-500 hover:bg-emerald-400 border-emerald-700'
                }`}
              >
                {isLandmarkUpgrade
                  ? `Bangun LANDMARK • ${formatRupiah(upgradeCost)}`
                  : `Bangun ${effectiveUpgradeTarget} Rumah • ${formatRupiah(upgradeCost)}`}
              </button>
              <button
                type="button"
                onClick={() => dispatchIntent({ type: 'SKIP_UPGRADE' })}
                className="chubby-btn py-2 px-4 rounded-2xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-display font-bold text-xs border-b-4 border-slate-400 cursor-pointer"
              >
                Lewati
              </button>
            </div>
          ) : isTakeoverPrompt ? (
            <div className="flex flex-col gap-2">
              <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-900">
                Ambil alih <strong>{tile.name}</strong> ({formatBuildingTier(currentHouses)}) dari{' '}
                <strong>{owner?.name}</strong>. Kunjungi lagi saat sudah 3 Rumah untuk bangun Landmark!
              </div>
              <button
                type="button"
                disabled={!takeoverCheck.ok}
                onClick={() => dispatchIntent({ type: 'TAKEOVER_PROPERTY' })}
                className="chubby-btn py-2.5 px-4 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-display font-bold text-sm border-b-4 border-rose-700 disabled:opacity-45 cursor-pointer"
              >
                Ambil Alih • {formatRupiah(takeoverCheck.cost)}
              </button>
              <button
                type="button"
                onClick={() => dispatchIntent({ type: 'SKIP_TAKEOVER' })}
                className="chubby-btn py-2 px-4 rounded-2xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-display font-bold text-xs border-b-4 border-slate-400 cursor-pointer"
              >
                Lewati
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
