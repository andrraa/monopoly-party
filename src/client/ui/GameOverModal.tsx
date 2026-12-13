import { formatRupiah } from '@shared/data/boardIndonesia';
import { calculateNetWorth } from '@shared/engine/rules';
import { getPawnMeta } from '../assets/manifest';
import { useGameStore } from '../store/gameStore';
import { CharacterAvatar } from './PasarMalamArt';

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040b18]/80 p-4">
      <div className="pm-panel max-w-md w-full p-6 text-center space-y-5">
        {winner && (
          <div className="flex flex-col items-center gap-2">
            <div
              className="w-20 h-20 rounded-2xl bg-[var(--cream)] p-1 overflow-hidden"
              style={{ border: `4px solid ${winner.color}` }}
            >
              <CharacterAvatar pawnId={winner.pawn} />
            </div>
            <h2 className="font-display font-extrabold text-[1.75rem] text-[color:var(--cream)] leading-tight">
              {winner.name} Merajai Nusantara!
            </h2>
            <p className="text-[length:var(--text-sm)] text-[color:var(--muted)]">
              {getPawnMeta(winner.pawn).name} keluar sebagai pemenang pasar malam ini.
            </p>
          </div>
        )}

        <div className="space-y-2 text-left">
          {ranked.map((p, idx) => (
            <div
              key={p.id}
              className="pm-surface flex items-center justify-between gap-3 px-3.5 py-2.5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-display font-extrabold text-[color:var(--kunyit)] tabular-nums">
                  #{idx + 1}
                </span>
                <div
                  className="w-9 h-9 rounded-lg bg-[var(--cream)] overflow-hidden p-0.5 shrink-0"
                  style={{ border: `2px solid ${p.color}` }}
                >
                  <CharacterAvatar pawnId={p.pawn} />
                </div>
                <span className="font-display font-bold text-[length:var(--text-body)] text-[color:var(--cream)] truncate">
                  {p.name}
                </span>
              </div>
              <span className="text-[length:var(--text-sm)] font-bold text-[color:var(--kunyit)] tabular-nums shrink-0">
                {p.bankrupt ? 'Bangkrut' : formatRupiah(p.netWorth)}
              </span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={leaveToLobby}
          className="pm-cta-gold w-full rounded-2xl py-3.5 text-[1.2rem] cursor-pointer"
        >
          Kembali ke Lobby
        </button>
      </div>
    </div>
  );
}
