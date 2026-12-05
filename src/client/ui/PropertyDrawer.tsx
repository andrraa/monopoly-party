import { GROUP_COLORS, formatRupiah, getTile } from '@shared/data/boardIndonesia';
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

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-2.5 sm:p-3">
      <div className="chubby-card rounded-3xl max-w-3xl w-full max-h-[90dvh] p-3.5 sm:p-4 flex flex-col gap-2.5 text-slate-800">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900">
              Properti {actor.name} ({ownedIndices.length})
            </h3>
            <p className="text-xs font-bold text-slate-500">
              Kas: {formatRupiah(actor.cash)} • Bank Stok: 🏠 {gameState.housesRemaining} | 🏨{' '}
              {gameState.hotelsRemaining}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveDrawer('none')}
            className="chubby-btn px-3 py-1.5 rounded-xl bg-slate-700 text-white font-display font-bold text-xs border-b-2 border-slate-900 cursor-pointer"
          >
            Tutup ✕
          </button>
        </div>

        {ownedIndices.length === 0 ? (
          <div className="py-10 text-center text-sm font-bold text-slate-500">
            Belum memiliki properti. Lempar dadu dan beli kota Nusantara!
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 overflow-y-auto pr-1">
            {ownedIndices.map((idx) => {
              const tile = getTile(idx);
              const prop = gameState.properties[idx];
              const buildOk = isTurnOwner && canBuildHouse(gameState, actor.id, idx).ok;
              const sellOk = isTurnOwner && canSellHouse(gameState, actor.id, idx).ok;
              const mortOk = isTurnOwner && canMortgageProperty(gameState, actor.id, idx).ok;
              const unmortCheck = canUnmortgageProperty(gameState, actor.id, idx);
              const unmortOk = isTurnOwner && unmortCheck.ok;

              return (
                <div
                  key={idx}
                  className="rounded-2xl bg-white border-2 border-slate-200 overflow-hidden flex flex-col justify-between"
                >
                  <div
                    className="px-2.5 py-1.5 text-white flex items-center justify-between"
                    style={{
                      backgroundColor: tile.group ? GROUP_COLORS[tile.group] : '#475569',
                    }}
                  >
                    <span className="font-display font-bold text-xs truncate">{tile.name}</span>
                    <span className="text-[11px] font-extrabold">
                      {prop.houses === 5
                        ? '🏨'
                        : prop.houses > 0
                        ? `🏠×${prop.houses}`
                        : prop.mortgaged
                        ? 'GADAI'
                        : ''}
                    </span>
                  </div>

                  <div className="p-2 flex flex-wrap gap-1.5">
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
        )}
      </div>
    </div>
  );
}
