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
      : mode === 'solo'
      ? gameState.players.find((p) => !p.isBot) ?? currentPlayer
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
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#040b18]/75 p-4"
      onClick={() => setActiveDrawer('none')}
    >
      <div
        className="pm-panel max-w-3xl w-full max-h-[88dvh] overflow-hidden p-5 flex flex-col gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="font-display font-extrabold text-[1.4rem] text-[color:var(--cream)] leading-tight">
              Aset {actor.name} ({ownedIndices.length})
            </h3>
            <p className="text-[length:var(--text-sm)] text-[color:var(--muted)] tabular-nums mt-0.5">
              Saldo: <b className="text-[color:var(--kunyit)]">{formatRupiah(actor.cash)}</b> · Stok Bank:{' '}
              {gameState.housesRemaining} Rumah, {gameState.hotelsRemaining} Hotel
            </p>
            {activeDebt && (
              <div className="mt-2 flex items-center flex-wrap gap-2 px-3 py-2 rounded-xl bg-[var(--brick)]/20 border border-[var(--brick)] text-[length:var(--text-sm)] text-[#ffd2cb]">
                <span className="tabular-nums">
                  Tagihan {formatRupiah(activeDebt.amount)} ({activeDebt.reason})
                  {!canPayDebtNow && ` · Kurang ${formatRupiah(activeDebt.amount - actor.cash)}`}
                </span>
                {canPayDebtNow && (
                  <button
                    type="button"
                    onClick={() => {
                      dispatchIntent({ type: 'PAY_DEBT' }, actor.id);
                      setActiveDrawer('none');
                    }}
                    className="pm-cta-daun px-3 py-1 rounded-lg text-[length:var(--text-sm)] cursor-pointer"
                  >
                    Lunasi {formatRupiah(activeDebt.amount)}
                  </button>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setActiveDrawer('none')}
            className="min-h-[44px] px-3.5 rounded-xl bg-[rgba(6,17,36,0.72)] border border-[var(--line)] text-[color:var(--cream)] font-bold text-[length:var(--text-sm)] cursor-pointer shrink-0"
          >
            Tutup
          </button>
        </div>

        {ownedIndices.length === 0 ? (
          <div className="py-10 text-center text-[length:var(--text-body)] text-[color:var(--muted)]">
            Belum memiliki properti. Kocok dadu dan beli kota pertamamu.
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto pr-1 pb-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-start">
              {ownedIndices.map((idx) => {
                const tile = getTile(idx);
                const prop = gameState.properties[idx];
                const swatch = tile.group
                  ? GROUP_COLORS[tile.group]
                  : tile.type === 'transport'
                  ? '#33415e'
                  : '#12907f';

                const buildCheck = isTurnOwner ? canBuildHouse(gameState, actor.id, idx) : { ok: false };
                const sellCheck = isTurnOwner ? canSellHouse(gameState, actor.id, idx) : { ok: false };
                const mortCheck = isTurnOwner
                  ? canMortgageProperty(gameState, actor.id, idx)
                  : { ok: false };
                const unmortCheck = isTurnOwner
                  ? canUnmortgageProperty(gameState, actor.id, idx)
                  : { ok: false };

                return (
                  <div key={idx} className="pm-surface overflow-hidden flex flex-col">
                    <div className="h-2.5 w-full" style={{ backgroundColor: swatch }} />
                    <div className="p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <b className="font-display text-[1.05rem] text-[color:var(--cream)] truncate">
                          {tile.shortName}
                        </b>
                        <span className="text-[length:var(--text-sm)] font-bold text-[color:var(--kunyit)] shrink-0">
                          {prop.mortgaged
                            ? 'Digadai'
                            : prop.houses === 5
                            ? 'Hotel'
                            : prop.houses > 0
                            ? `${prop.houses} Rumah`
                            : 'Tanah'}
                        </span>
                      </div>

                      <div className="text-[length:var(--text-sm)] text-[color:var(--muted)] tabular-nums">
                        Gadai +{formatRupiah(getMortgageValue(idx))}
                        {tile.houseCost ? ` · Bangun ${formatRupiah(tile.houseCost)}` : ''}
                      </div>

                      {isTurnOwner && (
                        <div className="grid grid-cols-2 gap-1.5 pt-1">
                          {tile.type === 'property' && (
                            <>
                              <button
                                type="button"
                                disabled={!buildCheck.ok}
                                onClick={() =>
                                  dispatchIntent({ type: 'BUILD_HOUSE', tileIndex: idx }, actor.id)
                                }
                                className="pm-transition min-h-[44px] rounded-lg bg-[var(--daun)] text-white font-bold text-[length:var(--text-sm)] disabled:opacity-35 cursor-pointer"
                              >
                                + Bangun
                              </button>
                              <button
                                type="button"
                                disabled={!sellCheck.ok}
                                onClick={() =>
                                  dispatchIntent({ type: 'SELL_HOUSE', tileIndex: idx }, actor.id)
                                }
                                className="pm-transition min-h-[44px] rounded-lg bg-[var(--oranye)] text-white font-bold text-[length:var(--text-sm)] disabled:opacity-35 cursor-pointer"
                              >
                                Jual R
                              </button>
                            </>
                          )}
                          {!prop.mortgaged ? (
                            <button
                              type="button"
                              disabled={!mortCheck.ok}
                              onClick={() =>
                                dispatchIntent({ type: 'MORTGAGE_PROPERTY', tileIndex: idx }, actor.id)
                              }
                              className="pm-transition col-span-2 min-h-[44px] rounded-lg bg-[rgba(255,255,255,0.08)] border border-[var(--line)] text-[color:var(--cream)] font-bold text-[length:var(--text-sm)] disabled:opacity-35 hover:border-[var(--kunyit)] cursor-pointer"
                            >
                              Gadai (+{formatRupiah(getMortgageValue(idx))})
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!unmortCheck.ok}
                              onClick={() =>
                                dispatchIntent({ type: 'UNMORTGAGE_PROPERTY', tileIndex: idx }, actor.id)
                              }
                              className="pm-transition col-span-2 min-h-[44px] rounded-lg bg-[var(--biru)] text-white font-bold text-[length:var(--text-sm)] disabled:opacity-35 cursor-pointer"
                            >
                              Tebus ({formatRupiah(getUnmortgageCost(idx))})
                            </button>
                          )}
                        </div>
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
