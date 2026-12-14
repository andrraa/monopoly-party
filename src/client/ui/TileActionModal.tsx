import { useEffect, useState } from 'react';
import { GROUP_COLORS, GROUP_LABELS, formatRupiah, getTile } from '@shared/data/boardIndonesia';
import {
  calculateRent,
  canTakeoverProperty,
  getAllowedUpgradeTargets,
  getMaxInitialBuyHousesForPlayer,
  getMortgageValue,
  getTakeoverCost,
  isLandmark,
} from '@shared/engine/rules';
import { getPawnMeta } from '../assets/manifest';
import { useGameStore } from '../store/gameStore';
import { CitySkylineSVG, RefereeCatSVG } from './PasarMalamArt';

function formatBuildingTier(houses: number): string {
  if (houses >= 5) return 'Hotel';
  if (houses === 0) return 'Tanah kosong';
  return `${houses} rumah joglo`;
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && inspectedTile !== null && !activeTileAction) {
        setInspectedTile(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspectedTile, activeTileAction, setInspectedTile]);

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
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040b18]/75 p-4">
        <div className="pm-panel max-w-md w-full p-5 space-y-4">
          <div>
            <h3 className="font-display font-extrabold text-[1.45rem] text-[color:var(--cream)] leading-tight">
              {debt.reason}
            </h3>
            <p className="text-[length:var(--text-body)] text-[color:var(--muted)] mt-1.5 tabular-nums">
              Tagihan <b className="text-[#ff9c8e]">{formatRupiah(debt.amount)}</b> · Saldomu{' '}
              <b className="text-[color:var(--kunyit)]">{formatRupiah(debtor.cash)}</b>
            </p>
            <p className="text-[length:var(--text-sm)] text-[color:var(--muted)] mt-1">
              Jual bangunan atau gadaikan properti untuk menambah uang tunai.
            </p>
          </div>

          <div className="grid gap-2.5">
            <button
              type="button"
              disabled={!enough}
              onClick={() => dispatchIntent({ type: 'PAY_DEBT' }, debtor.id)}
              className="pm-cta-daun w-full rounded-2xl py-3.5 text-[1.15rem] disabled:opacity-45 cursor-pointer"
            >
              Lunasi {formatRupiah(debt.amount)}
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer('properties')}
              className="pm-cta-gold w-full rounded-2xl py-3 text-[1.05rem] cursor-pointer"
            >
              Kelola &amp; Gadai Aset
            </button>
            <button
              type="button"
              onClick={() => dispatchIntent({ type: 'DECLARE_BANKRUPTCY' }, debtor.id)}
              className="pm-transition w-full min-h-[44px] rounded-xl bg-[var(--brick)]/20 border border-[var(--brick)]/55 text-[#ffd2cb] font-bold text-[length:var(--text-body)] hover:bg-[var(--brick)]/35 cursor-pointer"
            >
              Menyerah (Bangkrut)
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Chance / Community Card Reveal Modal with Referee Cat mascot
  if (!isBusyAnimating && gameState.lastCard) {
    const card = gameState.lastCard;
    const isChance = card.deck === 'chance';
    const cardOwner = currentPlayer;
    const canDismiss = canControlCurrent;

    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040b18]/75 p-4">
        <div className="pm-postcard pm-card-flip max-w-[400px] w-full overflow-hidden">
          <div
            className="px-5 py-4 flex items-center justify-between gap-3 text-white"
            style={{ backgroundColor: isChance ? '#c94c3a' : '#2e9e6b' }}
          >
            <div>
              <div className="text-[length:var(--text-sm)] font-bold opacity-90">
                {isChance ? 'Kartu Kejutan' : 'Dana Nusantara'}
              </div>
              <h3 className="font-display font-extrabold text-[1.55rem] leading-tight mt-0.5">
                {card.title}
              </h3>
            </div>
            <RefereeCatSVG deck={card.deck} className="w-[74px] h-[68px] shrink-0" />
          </div>

          <div className="p-5 space-y-4">
            <p className="text-[length:var(--text-body)] font-semibold text-[color:var(--ink)] leading-relaxed">
              {card.description}
            </p>
            <p className="text-[length:var(--text-sm)] text-[color:var(--ink-soft)]">
              Ditarik oleh <b className="text-[color:var(--ink)]">{cardOwner?.name ?? 'Pemain'}</b>
            </p>

            {canDismiss && cardOwner ? (
              <button
                type="button"
                onClick={() => dispatchIntent({ type: 'DISMISS_CARD' }, cardOwner.id)}
                className="pm-cta-daun w-full rounded-2xl py-3.5 text-[1.15rem] cursor-pointer"
              >
                Lanjutkan
              </button>
            ) : (
              <div className="text-center text-[length:var(--text-sm)] font-bold text-[color:var(--ink-soft)] py-2">
                Menunggu {cardOwner?.name ?? 'pemain'} melanjutkan...
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 3. Property Postcard Modal (Buy / Upgrade / Takeover / Inspect)
  const tileIndex = activeTileAction ? activeTileAction.tileIndex : inspectedTile;
  if (tileIndex === null) return null;

  const tile = getTile(tileIndex);
  const prop = gameState.properties[tileIndex];
  const owner = prop?.ownerId ? gameState.players.find((p) => p.id === prop.ownerId) : null;
  const skylineColor = tile.group
    ? GROUP_COLORS[tile.group]
    : tile.type === 'transport'
    ? '#33415e'
    : tile.type === 'utility'
    ? '#12907f'
    : '#5f3c1a';

  const groupLabel = tile.group
    ? GROUP_LABELS[tile.group]
    : tile.type === 'transport'
    ? 'Transportasi'
    : tile.type === 'utility'
    ? 'Utilitas'
    : 'Petak khusus';

  const isBuyMode = activeTileAction?.kind === 'BUY_OR_AUCTION';
  const isUpgradeMode = activeTileAction?.kind === 'UPGRADE_PROPERTY';
  const isTakeoverMode = activeTileAction?.kind === 'TAKEOVER_PROPERTY';
  const isForcedAction = Boolean(activeTileAction);

  // Build Buy options
  const maxBuyHouses =
    isBuyMode && currentPlayer && tile.type === 'property'
      ? Math.min(getMaxInitialBuyHousesForPlayer(currentPlayer), gameState.housesRemaining)
      : 0;
  const clampedBuyHouses = Math.min(selectedBuyHouses, maxBuyHouses);
  const buyTotalCost =
    (tile.price ?? 0) + (tile.houseCost ?? 0) * (tile.type === 'property' ? clampedBuyHouses : 0);
  const canAffordBuy = Boolean(currentPlayer && currentPlayer.cash >= buyTotalCost);

  // Build Upgrade options
  const upgradeTargets =
    isUpgradeMode && currentPlayer
      ? getAllowedUpgradeTargets(gameState, currentPlayer.id, tileIndex)
      : [];
  const validUpgradeTarget = upgradeTargets.includes(selectedUpgradeTarget)
    ? selectedUpgradeTarget
    : upgradeTargets[0] ?? null;
  const currentHouses = prop?.houses ?? 0;
  const upgradeDeltaCost =
    validUpgradeTarget !== null && tile.houseCost
      ? validUpgradeTarget === 5
        ? tile.houseCost
        : (validUpgradeTarget - currentHouses) * tile.houseCost
      : 0;
  const canAffordUpgrade = Boolean(
    currentPlayer && validUpgradeTarget !== null && currentPlayer.cash >= upgradeDeltaCost
  );

  // Takeover check
  const takeoverCheck: { ok: boolean; reason?: string } =
    isTakeoverMode && currentPlayer
      ? canTakeoverProperty(gameState, currentPlayer.id, tileIndex)
      : { ok: false };
  const takeoverCost = getTakeoverCost(gameState, tileIndex);

  // Rent rows for clean postcard table
  const rentRows: Array<[string, string]> = [];
  if (tile.type === 'property' && tile.rent) {
    rentRows.push(['Sewa tanah kosong', formatRupiah(tile.rent[0])]);
    rentRows.push(['Dengan 1 rumah joglo', formatRupiah(tile.rent[1])]);
    rentRows.push(['Dengan 2 rumah joglo', formatRupiah(tile.rent[2])]);
    rentRows.push(['Dengan 3 rumah joglo', formatRupiah(tile.rent[3])]);
    rentRows.push(['Dengan Hotel (Landmark)', formatRupiah(tile.rent[5])]);
    rentRows.push(['Nilai gadai', formatRupiah(getMortgageValue(tileIndex))]);
  } else if (tile.type === 'transport') {
    rentRows.push(['Sewa 1 transportasi', formatRupiah(25)]);
    rentRows.push(['Sewa 2 transportasi', formatRupiah(50)]);
    rentRows.push(['Sewa 3 transportasi', formatRupiah(100)]);
    rentRows.push(['Sewa 4 transportasi', formatRupiah(200)]);
    rentRows.push(['Nilai gadai', formatRupiah(getMortgageValue(tileIndex))]);
  } else if (tile.type === 'utility') {
    rentRows.push(['Punya 1 utilitas', '4x angka dadu']);
    rentRows.push(['Punya PLN dan PDAM', '10x angka dadu']);
    rentRows.push(['Nilai gadai', formatRupiah(getMortgageValue(tileIndex))]);
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#040b18]/72 p-4"
      onClick={() => {
        if (!isForcedAction) setInspectedTile(null);
      }}
    >
      <div
        className="pm-postcard relative w-[min(420px,100%)] max-h-[calc(100dvh-32px)] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {!isForcedAction && (
          <button
            type="button"
            aria-label="Tutup kartu"
            onClick={() => setInspectedTile(null)}
            className="absolute top-2.5 right-2.5 z-10 w-10 h-10 rounded-full bg-[#fffaf0]/92 text-[color:var(--ink)] font-extrabold text-lg leading-none grid place-items-center shadow cursor-pointer hover:bg-white"
          >
            ×
          </button>
        )}

        {/* Skyline Header */}
        <div className="h-[124px] relative">
          <CitySkylineSVG color={skylineColor} />
        </div>

        {/* Postcard Body */}
        <div className="p-5 relative">
          {owner && (
            <div
              className="absolute top-3.5 right-4 border-[3px] border-[var(--brick)] text-[color:var(--brick)] font-display font-extrabold px-2.5 py-0.5 rounded-md text-[0.95rem] tracking-[0.06em] opacity-85 pointer-events-none"
              style={{ transform: 'rotate(-7deg)' }}
            >
              {prop?.mortgaged ? 'DIGADAI' : 'DIMILIKI'}
            </div>
          )}

          <h3 className="font-display font-extrabold text-[1.65rem] leading-[1.05] text-[color:var(--ink)] pr-24">
            {tile.name}
          </h3>
          <p className="text-[color:var(--ink-soft)] text-[length:var(--text-sm)] font-semibold mt-0.5">
            {groupLabel}
            {prop && prop.houses > 0 ? `, ${formatBuildingTier(prop.houses)} berdiri` : ''}
          </p>

          {tile.price && (
            <div className="flex items-baseline justify-between mt-3.5 pb-3 border-b-2 border-dashed border-[#e3cf9f]">
              <span className="text-[color:var(--ink-soft)] font-semibold text-[length:var(--text-body)]">
                Harga beli
              </span>
              <b className="font-display font-extrabold text-[1.5rem] text-[color:var(--ink)] tabular-nums">
                {formatRupiah(tile.price)}
              </b>
            </div>
          )}

          {tile.subtitle && !tile.price && (
            <p className="mt-3 text-[length:var(--text-body)] text-[color:var(--ink-soft)] leading-relaxed">
              {tile.subtitle}
            </p>
          )}

          {rentRows.length > 0 && (
            <table className="w-full border-collapse mt-3 text-[length:var(--text-sm)]">
              <tbody>
                {rentRows.map(([label, val]) => (
                  <tr key={label} className="border-b border-[#efe3c8] last:border-b-0">
                    <td className="py-1.5 text-[color:var(--ink-soft)]">{label}</td>
                    <td className="py-1.5 text-right font-bold text-[color:var(--ink)] tabular-nums">
                      {val}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Owner / Balance line */}
          {tile.price && (
            <p className="mt-3 text-[length:var(--text-sm)] text-[color:var(--ink-soft)] leading-relaxed">
              {owner ? (
                <>
                  Pemilik: <b className="text-[color:var(--ink)]">{owner.name}</b> (
                  {getPawnMeta(owner.pawn).name}).
                  {!prop?.mortgaged && (
                    <>
                      {' '}
                      Sewa saat ini{' '}
                      <b className="text-[color:var(--ink)] tabular-nums">
                        {formatRupiah(calculateRent(gameState, tileIndex, 7))}
                      </b>
                      .
                    </>
                  )}
                  {isLandmark(prop) && ' Hotel ini kebal ambil alih.'}
                </>
              ) : (
                <>
                  Belum ada pemilik.
                  {currentPlayer && (
                    <>
                      {' '}
                      Saldo {currentPlayer.name}:{' '}
                      <b className="text-[color:var(--ink)] tabular-nums">
                        {formatRupiah(currentPlayer.cash)}
                      </b>
                      .
                    </>
                  )}
                </>
              )}
            </p>
          )}

          {/* BUY_OR_AUCTION Controls */}
          {isBuyMode && currentPlayer && (
            <div className="mt-4 space-y-3">
              {tile.type === 'property' && tile.houseCost && maxBuyHouses > 0 && (
                <div className="rounded-xl bg-[#f8eed6] border border-[#e3cf9f] p-2.5 space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[length:var(--text-sm)] font-extrabold text-[color:var(--ink)]">
                      Paket Tanah + Bangunan
                    </span>
                    <span className="text-[12px] font-bold text-[color:var(--ink-soft)] tabular-nums">
                      +{formatRupiah(tile.houseCost)}/rumah
                    </span>
                  </div>
                  <div
                    className="grid gap-1.5"
                    style={{ gridTemplateColumns: `repeat(${maxBuyHouses + 1}, minmax(0, 1fr))` }}
                    role="group"
                    aria-label="Pilih paket tanah dan bangunan saat beli"
                  >
                    {Array.from({ length: maxBuyHouses + 1 }, (_, n) => {
                      const optTotal = (tile.price ?? 0) + (tile.houseCost ?? 0) * n;
                      return (
                        <button
                          key={n}
                          type="button"
                          aria-pressed={clampedBuyHouses === n}
                          onClick={() => setSelectedBuyHouses(n)}
                          className={`pm-transition min-h-[46px] px-1.5 py-1.5 rounded-lg text-center leading-tight cursor-pointer ${
                            clampedBuyHouses === n
                              ? 'bg-[var(--ink)] text-[color:var(--cream)] shadow-sm'
                              : 'bg-[#fffaf0] text-[color:var(--ink)] border border-[#e3cf9f] hover:border-[var(--ink)]/50'
                          }`}
                        >
                          <div className="text-[12px] font-extrabold">
                            {n === 0 ? 'Tanah saja' : `Tanah + ${n}R`}
                          </div>
                          <div
                            className={`text-[11px] font-bold tabular-nums mt-0.5 ${
                              clampedBuyHouses === n
                                ? 'text-[color:var(--kunyit)]'
                                : 'text-[color:var(--ink-soft)]'
                            }`}
                          >
                            {formatRupiah(optTotal)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="text-[12px] font-semibold text-[color:var(--ink-soft)]">
                    Paket dipilih:{' '}
                    <b className="text-[color:var(--ink)]">
                      {clampedBuyHouses === 0
                        ? 'Tanah kosong saja'
                        : `Tanah + ${clampedBuyHouses} Rumah Joglo`}
                    </b>{' '}
                    · Total <b className="text-[color:var(--ink)] tabular-nums">{formatRupiah(buyTotalCost)}</b>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={!canAffordBuy}
                onClick={() =>
                  dispatchIntent(
                    { type: 'BUY_PROPERTY', houses: clampedBuyHouses },
                    currentPlayer.id
                  )
                }
                className="pm-cta-daun w-full min-h-[48px] rounded-xl py-3.5 text-[1.1rem] disabled:opacity-45 cursor-pointer"
              >
                {canAffordBuy
                  ? clampedBuyHouses > 0
                    ? `Beli Paket Tanah + ${clampedBuyHouses}R (${formatRupiah(buyTotalCost)})`
                    : `Beli Tanah (${formatRupiah(buyTotalCost)})`
                  : 'Saldo tidak cukup'}
              </button>

              <button
                type="button"
                onClick={() => dispatchIntent({ type: 'DECLINE_PROPERTY' }, currentPlayer.id)}
                className="pm-transition w-full min-h-[44px] rounded-xl border border-[#d9c49a] text-[color:var(--ink-soft)] font-bold text-[length:var(--text-body)] hover:bg-[#f3e6ca] cursor-pointer"
              >
                Lewati saja
              </button>
            </div>
          )}

          {/* UPGRADE_PROPERTY Controls */}
          {isUpgradeMode && currentPlayer && (
            <div className="mt-4 space-y-3">
              {upgradeTargets.length > 0 && (
                <div>
                  <div className="text-[length:var(--text-sm)] font-bold text-[color:var(--ink-soft)] mb-1.5">
                    Pilih tingkatan bangunan baru
                  </div>
                  <div className="flex bg-[#f3e6ca] rounded-xl p-1 gap-1">
                    {upgradeTargets.map((target) => (
                      <button
                        key={target}
                        type="button"
                        aria-pressed={validUpgradeTarget === target}
                        onClick={() => setSelectedUpgradeTarget(target)}
                        className={`pm-transition flex-1 min-h-[44px] rounded-lg text-[length:var(--text-sm)] font-bold cursor-pointer ${
                          validUpgradeTarget === target
                            ? 'bg-[var(--ink)] text-[color:var(--cream)]'
                            : 'text-[color:var(--ink-soft)] hover:text-[color:var(--ink)]'
                        }`}
                      >
                        {target === 5 ? 'Hotel' : `${target} Rumah`}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={!canAffordUpgrade || validUpgradeTarget === null}
                onClick={() => {
                  if (validUpgradeTarget === null) return;
                  dispatchIntent(
                    { type: 'BUILD_HOUSE', tileIndex, targetHouses: validUpgradeTarget },
                    currentPlayer.id
                  );
                }}
                className="pm-cta-daun w-full rounded-xl py-3.5 text-[1.15rem] disabled:opacity-45 cursor-pointer"
              >
                {validUpgradeTarget === 5
                  ? `Bangun Hotel, ${formatRupiah(upgradeDeltaCost)}`
                  : `Upgrade ke ${validUpgradeTarget} Rumah, ${formatRupiah(upgradeDeltaCost)}`}
              </button>

              <button
                type="button"
                onClick={() => dispatchIntent({ type: 'SKIP_UPGRADE' }, currentPlayer.id)}
                className="pm-transition w-full min-h-[44px] rounded-xl border border-[#d9c49a] text-[color:var(--ink-soft)] font-bold text-[length:var(--text-body)] hover:bg-[#f3e6ca] cursor-pointer"
              >
                Nanti dulu
              </button>
            </div>
          )}

          {/* TAKEOVER_PROPERTY Controls */}
          {isTakeoverMode && currentPlayer && (
            <div className="mt-4 space-y-3">
              <div className="rounded-xl bg-[#fcebe6] border border-[#e3a397] p-3 space-y-1.5 text-[12px] text-[color:var(--ink)]">
                <div className="font-extrabold text-[length:var(--text-sm)] text-[color:var(--brick)]">
                  Aturan Ambil Alih Properti Lawan
                </div>
                <div className="flex items-baseline justify-between gap-2 tabular-nums">
                  <span className="text-[color:var(--ink-soft)]">Harga (2× nilai tanah &amp; rumah)</span>
                  <b className="text-[color:var(--ink)]">{formatRupiah(takeoverCost)}</b>
                </div>
                <div className="text-[color:var(--ink-soft)] leading-snug">
                  <b>Syarat:</b> Kota non-Hotel &amp; tidak digadai; uang dibayar ke{' '}
                  <b className="text-[color:var(--ink)]">{owner?.name ?? 'pemilik lama'}</b>.
                </div>
                <div className="text-[color:var(--ink-soft)] leading-snug">
                  <b>Akibat ke bangunan:</b>{' '}
                  {prop && prop.houses > 0 ? (
                    <>
                      <b className="text-[color:var(--ink)]">
                        {prop.houses} Rumah Joglo
                      </b>{' '}
                      yang berdiri tetap utuh dan ikut berpindah ke{' '}
                      <b className="text-[color:var(--ink)]">{currentPlayer.name}</b>.
                    </>
                  ) : (
                    <>
                      Kepemilikan tanah langsung berpindah ke{' '}
                      <b className="text-[color:var(--ink)]">{currentPlayer.name}</b>.
                    </>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={!takeoverCheck.ok}
                onClick={() => dispatchIntent({ type: 'TAKEOVER_PROPERTY' }, currentPlayer.id)}
                className="pm-cta-brick w-full min-h-[48px] rounded-xl py-3.5 text-[1.1rem] disabled:opacity-45 cursor-pointer"
              >
                {takeoverCheck.ok
                  ? `Ambil Alih (${formatRupiah(takeoverCost)})`
                  : takeoverCheck.reason ?? 'Saldo tidak cukup'}
              </button>
              <button
                type="button"
                onClick={() => dispatchIntent({ type: 'SKIP_TAKEOVER' }, currentPlayer.id)}
                className="pm-transition w-full min-h-[44px] rounded-xl border border-[#d9c49a] text-[color:var(--ink-soft)] font-bold text-[length:var(--text-body)] hover:bg-[#f3e6ca] cursor-pointer"
              >
                Tidak jadi
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
