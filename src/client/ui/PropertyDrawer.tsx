import { COLOR_GROUP_TILES, GROUP_COLORS, formatRupiah, getTile } from '@shared/data/boardIndonesia';
import {
  canBuildHouse,
  canMortgageProperty,
  canSellHouse,
  canUnmortgageProperty,
  getMortgageValue,
  getPlayerProperties,
  getUnmortgageCost,
} from '@shared/engine/rules';
import { useGameStore } from '../store/gameStore';

export function PropertyDrawer() {
  const { mode, gameState, localPlayerId, activeDrawer, setActiveDrawer, dispatchIntent } =
    useGameStore();

  if (activeDrawer !== 'properties') return null;

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const actor =
    mode === 'online'
      ? gameState.players.find((p) => p.id === localPlayerId)
      : gameState.phase === 'DEBT_RESOLUTION' && gameState.pendingDebt
      ? gameState.players.find((p) => p.id === gameState.pendingDebt!.debtorId)
      : currentPlayer;

  if (!actor) return null;

  const ownedIndices = getPlayerProperties(gameState, actor.id);
  const isTurnOwner =
    !actor.isBot &&
    ((actor.id === currentPlayer?.id &&
      (gameState.phase === 'PRE_ROLL' || gameState.phase === 'TILE_ACTION')) ||
      (gameState.phase === 'DEBT_RESOLUTION' && gameState.pendingDebt?.debtorId === actor.id));

  const activeDebt =
    gameState.phase === 'DEBT_RESOLUTION' && gameState.pendingDebt?.debtorId === actor.id
      ? gameState.pendingDebt
      : null;
  const canPayDebtNow = Boolean(activeDebt && actor.cash >= activeDebt.amount);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 safe-hud"
      onClick={() => setActiveDrawer('none')}
    >
      <div
        className="chubby-card rounded-3xl max-w-3xl w-full max-h-full overflow-hidden p-3 sm:p-4 flex flex-col gap-2 text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 leading-tight">
              Properti {actor.name} ({ownedIndices.length})
            </h3>
            <p className="text-[11px] sm:text-xs font-bold text-slate-500">
              Kas: {formatRupiah(actor.cash)} • Stok Bank: {gameState.housesRemaining} Rumah |{' '}
              {gameState.hotelsRemaining} Hotel
            </p>
            {activeDebt ? (
              <div className="mt-1 flex items-center flex-wrap gap-1.5 px-2.5 py-1 rounded-xl bg-rose-50 border border-rose-300 text-[11px] font-extrabold text-rose-800">
                <span>
                  Tagihan: {formatRupiah(activeDebt.amount)} ({activeDebt.reason})
                  {!canPayDebtNow && ` • Kurang ${formatRupiah(activeDebt.amount - actor.cash)}`}
                </span>
                {canPayDebtNow && (
                  <button
                    type="button"
                    onClick={() => {
                      dispatchIntent({ type: 'PAY_DEBT' }, actor.id);
                      setActiveDrawer('none');
                    }}
                    className="chubby-btn px-2.5 py-0.5 rounded-lg bg-emerald-500 text-white font-display text-[11px] font-bold border-b-2 border-emerald-700 cursor-pointer"
                  >
                    Lunasi {formatRupiah(activeDebt.amount)}
                  </button>
                )}
              </div>
            ) : (
              <p className="text-[11px] font-semibold text-amber-800 mt-0.5">
                Putaran 1: maks 2 Rumah • Lewat MULAI: 3 Rumah • Kunjungi lagi di 3 Rumah → Landmark (kebal ambil alih).
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setActiveDrawer('none')}
            className="chubby-btn shrink-0 px-3 py-1.5 rounded-xl bg-slate-700 text-white font-display font-bold text-xs border-b-2 border-slate-900 cursor-pointer"
          >
            Tutup ✕
          </button>
        </div>

        {ownedIndices.length === 0 ? (
          <div className="py-10 text-center text-sm font-bold text-slate-500">
            Belum memiliki properti. Lempar dadu dan beli kota Nusantara!
          </div>
        ) : (
          /* Keep scroll container separate from CSS grid so iOS Safari does not squash grid rows */
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y pr-1 pb-1">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 items-start">
            {ownedIndices.map((idx) => {
              const tile = getTile(idx);
              const prop = gameState.properties[idx];
              const isVisitingThisTile =
                gameState.phase === 'TILE_ACTION' &&
                gameState.pendingTileAction?.kind === 'UPGRADE_PROPERTY' &&
                gameState.pendingTileAction.playerId === actor.id &&
                gameState.pendingTileAction.tileIndex === idx;
              const buildCheck = canBuildHouse(gameState, actor.id, idx);
              const buildOk = isTurnOwner && isVisitingThisTile && buildCheck.ok;
              const sellOk = isTurnOwner && canSellHouse(gameState, actor.id, idx).ok;
              const mortOk = isTurnOwner && canMortgageProperty(gameState, actor.id, idx).ok;
              const unmortCheck = canUnmortgageProperty(gameState, actor.id, idx);
              const unmortOk = isTurnOwner && unmortCheck.ok;

              const groupTiles = tile.group ? COLOR_GROUP_TILES[tile.group] : null;
              const groupOwnedCount = groupTiles
                ? groupTiles.filter((tIdx) => gameState.properties[tIdx]?.ownerId === actor.id).length
                : 0;
              const groupTotalCount = groupTiles?.length ?? 0;
              const hasMonopoly = groupTotalCount > 0 && groupOwnedCount === groupTotalCount;
              const buildBlockHint =
                tile.type !== 'property'
                  ? null
                  : prop.houses >= 5
                  ? 'Landmark (kebal ambil alih).'
                  : !isTurnOwner
                  ? 'Hanya bisa bangun saat giliranmu.'
                  : !isVisitingThisTile
                  ? prop.houses === 3
                    ? 'Mendarat lagi di kota ini untuk bangun Landmark.'
                    : 'Mendarat lagi di kota ini untuk upgrade rumah.'
                  : !buildCheck.ok
                  ? buildCheck.reason ?? null
                  : null;

              return (
                <div
                  key={idx}
                  className="rounded-2xl bg-white border-2 border-slate-200 overflow-hidden flex flex-col"
                >
                  <div
                    className="px-2.5 py-1.5 text-white flex items-center justify-between gap-1"
                    style={{
                      backgroundColor: tile.group ? GROUP_COLORS[tile.group] : '#475569',
                    }}
                  >
                    <span className="font-display font-bold text-xs truncate">{tile.name}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      {groupTotalCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-black/25 text-[10px] font-extrabold">
                          {hasMonopoly ? 'Monopoli' : `${groupOwnedCount}/${groupTotalCount}`}
                        </span>
                      )}
                      {prop.houses > 0 && (
                        <span className="text-[10px] font-extrabold px-1 rounded bg-black/25">
                          {prop.houses === 5 ? 'LANDMARK' : `${prop.houses}R`}
                        </span>
                      )}
                      {prop.mortgaged && (
                        <span className="px-1 rounded bg-black/35 text-[10px] font-extrabold">
                          GADAI
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-2 flex flex-wrap gap-1.5">
                    {buildBlockHint && (
                      <div className="w-full text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 leading-tight">
                        {buildBlockHint}
                      </div>
                    )}
                    {tile.type === 'property' && (
                      <>
                        <button
                          type="button"
                          disabled={!buildOk}
                          onClick={() =>
                            dispatchIntent({ type: 'BUILD_HOUSE', tileIndex: idx }, actor.id)
                          }
                          className="flex-1 min-h-[34px] py-1.5 px-2 rounded-lg bg-emerald-500 text-white text-[11px] font-extrabold disabled:opacity-35 cursor-pointer"
                        >
                          +Bangun ({tile.houseCost}K)
                        </button>
                        <button
                          type="button"
                          disabled={!sellOk}
                          onClick={() =>
                            dispatchIntent({ type: 'SELL_HOUSE', tileIndex: idx }, actor.id)
                          }
                          className="flex-1 min-h-[34px] py-1.5 px-2 rounded-lg bg-amber-400 text-amber-950 text-[11px] font-extrabold disabled:opacity-35 cursor-pointer"
                        >
                          -Jual
                        </button>
                      </>
                    )}

                    {!prop.mortgaged ? (
                      <button
                        type="button"
                        disabled={!mortOk}
                        onClick={() =>
                          dispatchIntent({ type: 'MORTGAGE_PROPERTY', tileIndex: idx }, actor.id)
                        }
                        className="w-full min-h-[34px] py-1.5 px-2 rounded-lg bg-slate-200 text-slate-800 text-[11px] font-extrabold disabled:opacity-35 cursor-pointer"
                      >
                        Gadai (+{getMortgageValue(idx)}K)
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!unmortOk}
                        onClick={() =>
                          dispatchIntent({ type: 'UNMORTGAGE_PROPERTY', tileIndex: idx }, actor.id)
                        }
                        className="w-full min-h-[34px] py-1.5 px-2 rounded-lg bg-sky-500 text-white text-[11px] font-extrabold disabled:opacity-35 cursor-pointer"
                      >
                        Tebus (-{getUnmortgageCost(idx)}K)
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
