import { formatRupiah } from '@shared/data/boardIndonesia';
import { calculateNetWorth } from '@shared/engine/rules';
import { useGameStore } from '../store/gameStore';

export function GameOverModal() {
  const { gameState, leaveToLobby } = useGameStore();

  if (gameState.phase !== 'GAME_OVER') return null;

  const winner = gameState.players.find((p) => p.id === gameState.winnerId);
  const ranked = [...gameState.players]
    .map((p) => ({
      ...p,
      netWorth: calculateNetWorth(gameState, p.id),
    }))
    .sort((a, b) => Number(a.bankrupt) - Number(b.bankrupt) || b.netWorth - a.netWorth);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3">
      <div className="chubby-card rounded-3xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-4 sm:p-5 flex flex-col gap-3 text-slate-800 text-center">
        <div className="font-display text-xs font-bold uppercase tracking-wider text-amber-600">
          Permainan Selesai!
        </div>
        <h2 className="font-display text-2xl font-bold text-slate-900">
          🏆 {winner?.name ?? 'Pemenang'} Merajai Nusantara!
        </h2>

        <div className="space-y-1.5 text-left">
          {ranked.map((p, idx) => (
            <div
              key={p.id}
              className="flex items-center justify-between px-3 py-2 rounded-2xl bg-white border-2 border-amber-200"
            >
              <div className="flex items-center gap-2">
                <span className="font-display font-bold text-sm text-amber-700">#{idx + 1}</span>
                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: p.color }} />
                <span className="font-display font-bold text-sm">{p.name}</span>
              </div>
              <span className="text-xs font-extrabold text-emerald-700">
                {p.bankrupt ? 'BANGKRUT' : `Net Worth: ${formatRupiah(p.netWorth)}`}
              </span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={leaveToLobby}
          className="chubby-btn mt-1 py-3 px-6 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-bold text-base border-b-4 border-emerald-700 cursor-pointer"
        >
          Kembali ke Lobby
        </button>
      </div>
    </div>
  );
}
