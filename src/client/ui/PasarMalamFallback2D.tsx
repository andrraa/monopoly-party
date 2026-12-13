import { Component, type ErrorInfo, type ReactNode } from 'react';
import { BOARD_TILES, GROUP_COLORS, formatRupiah } from '@shared/data/boardIndonesia';
import type { GameState, PawnId } from '@shared/types/game';
import { PAWN_ASSETS } from '../assets/manifest';
import { CharacterAvatar } from './PasarMalamArt';

interface ErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class WebGLErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_err: Error, _info: ErrorInfo) {
    // Gracefully fall back to 2D Pasar Malam stage/board if WebGL context fails at runtime.
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export function LobbyStageFallback2D({
  selectedPawn,
  activeColor,
  takenColors,
  onSelectPawn,
}: {
  selectedPawn: PawnId;
  activeColor: string;
  takenColors: Partial<Record<PawnId, string>>;
  onSelectPawn?: (pawn: PawnId) => void;
}) {
  return (
    <div className="relative w-full h-full flex flex-col justify-between overflow-hidden select-none bg-gradient-to-b from-[#0d2450] via-[#0e274c] to-[#091830] p-4 sm:p-5">
      {/* Night stars + hanging lights SVG backdrop */}
      <svg
        viewBox="0 0 600 220"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 w-full h-[55%] opacity-90"
      >
        <circle cx="72" cy="36" r="2.5" fill="#fff3d6" opacity="0.8" />
        <circle cx="164" cy="24" r="1.8" fill="#fff3d6" opacity="0.7" />
        <circle cx="290" cy="40" r="2.2" fill="#fff3d6" opacity="0.85" />
        <circle cx="432" cy="22" r="2" fill="#fff3d6" opacity="0.75" />
        <circle cx="526" cy="44" r="2.5" fill="#fff3d6" opacity="0.8" />
        <circle cx="520" cy="68" r="16" fill="#f6e27a" opacity="0.22" />
        <path d="M20 56 Q 300 124 580 56" fill="none" stroke="#0a1830" strokeWidth="2.5" />
        {[
          [75, 76, '#f2b705'],
          [145, 89, '#f07d2b'],
          [220, 96, '#e56aa0'],
          [300, 99, '#7fd1c0'],
          [380, 96, '#f6e27a'],
          [455, 89, '#ff8a70'],
          [525, 76, '#f2b705'],
        ].map(([cx, cy, fill], i) => (
          <circle
            key={i}
            cx={cx as number}
            cy={cy as number}
            r="5.5"
            fill={fill as string}
            className="pm-bulb"
            style={{ color: fill as string }}
          />
        ))}
      </svg>

      {/* Warm spotlight halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 bottom-16 -translate-x-1/2 w-[82%] h-44 rounded-full blur-2xl opacity-35"
        style={{ background: 'radial-gradient(circle, #ffb85c 0%, rgba(255,184,92,0) 70%)' }}
      />

      {/* Top subtle mode note */}
      <div className="relative z-10 flex justify-end">
        <span className="pm-chip px-3 py-1 text-[length:var(--text-sm)] text-[color:var(--muted)]">
          Tampilan 2D (WebGL nonaktif)
        </span>
      </div>

      {/* Interactive 6-Character Arc on Stepped Wooden Stage */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-end pb-6">
        <div className="relative w-full max-w-[540px] grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-1 items-end px-2 z-10">
          {PAWN_ASSETS.map((pawn, idx) => {
            const isSelected = pawn.id === selectedPawn;
            const discColor = takenColors[pawn.id] ?? '#33415e';
            // Subtle arc depth on desktop
            const arcLift = idx === 2 || idx === 3 ? '-translate-y-2' : idx === 1 || idx === 4 ? '-translate-y-1' : '';
            return (
              <button
                key={pawn.id}
                type="button"
                onClick={() => onSelectPawn?.(pawn.id)}
                title={pawn.name}
                className={`pm-transition group flex flex-col items-center justify-end cursor-pointer bg-transparent border-0 p-1 ${
                  isSelected ? 'scale-115 -translate-y-4 z-20' : `${arcLift} hover:-translate-y-2`
                }`}
              >
                <div className="w-[70px] h-[70px] sm:w-[76px] sm:h-[76px] drop-shadow-[0_8px_12px_rgba(0,0,0,0.45)]">
                  <CharacterAvatar pawnId={pawn.id} />
                </div>
                <div
                  className="w-14 h-3.5 rounded-full -mt-1.5 border-2 transition-transform"
                  style={{
                    backgroundColor: discColor,
                    borderColor: isSelected ? activeColor : 'rgba(255,243,214,0.22)',
                    boxShadow: isSelected ? `0 0 14px ${activeColor}` : '0 4px 8px rgba(0,0,0,0.4)',
                  }}
                />
              </button>
            );
          })}
        </div>

        {/* Stepped Wooden Stage + Red Carpet */}
        <div className="relative w-[92%] max-w-[520px] -mt-3">
          <div className="h-7 rounded-[100%] bg-[#a5713d] border-t-2 border-[#d4a36a] shadow-inner relative overflow-hidden">
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-4 rounded-full bg-[#a83a2b]" />
          </div>
          <div className="h-4 mx-1 -mt-2.5 rounded-b-[100%] bg-[#8a5a2b] border-b-4 border-[#5f3c1a] shadow-[0_14px_26px_rgba(0,0,0,0.5)]" />
        </div>
      </div>

      {/* Bottom hint matching 3D stage */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="pm-chip px-3.5 py-1.5 text-[length:var(--text-sm)] text-[color:var(--muted)]">
          Ketuk karakter di panggung untuk memilih
        </div>
      </div>
    </div>
  );
}

function getTileGridCell(index: number): { col: number; row: number } {
  if (index === 0) return { col: 11, row: 11 };
  if (index < 10) return { col: 11 - index, row: 11 };
  if (index === 10) return { col: 1, row: 11 };
  if (index < 20) return { col: 1, row: 21 - index };
  if (index === 20) return { col: 1, row: 1 };
  if (index < 30) return { col: index - 19, row: 1 };
  if (index === 30) return { col: 11, row: 1 };
  return { col: 11, row: index - 29 };
}

export function BoardFallback2D({
  gameState,
  onSelectTile,
}: {
  gameState: GameState;
  onSelectTile: (tileIndex: number) => void;
}) {
  const currentPlayer = gameState.players[gameState.currentPlayerIndex];

  return (
    <div className="relative w-full h-full flex items-center justify-center p-2.5 pt-24 sm:pt-16 pb-3 sm:pb-12 bg-[#0b1e3a] overflow-hidden">
      {/* Square Wooden-Rimmed Board Container */}
      <div className="relative aspect-square w-[min(100%,calc(100dvh-240px))] max-w-full max-h-full rounded-[18px] p-1.5 sm:p-2 bg-[#8a5a2b] border-4 border-[#5f3c1a] shadow-[0_24px_48px_rgba(0,0,0,0.55)]">
        <div
          className="relative w-full h-full grid gap-[2px] bg-[#5f3c1a] rounded-[10px] overflow-hidden"
          style={{
            gridTemplateColumns: '1.35fr repeat(9, 1fr) 1.35fr',
            gridTemplateRows: '1.35fr repeat(9, 1fr) 1.35fr',
          }}
        >
          {/* Center Alun-Alun Plaza */}
          <div
            className="relative flex flex-col items-center justify-center text-center p-3 bg-[#f6d488] text-[color:var(--ink)] overflow-hidden"
            style={{ gridColumn: '2 / 11', gridRow: '2 / 11' }}
          >
            {/* Decorative circle */}
            <div className="w-[62%] aspect-square rounded-full bg-[#ffedb8] border-[3px] border-[#c94c3a]/75 flex flex-col items-center justify-center p-2 shadow-inner">
              {/* Mini Monas SVG */}
              <svg viewBox="0 0 60 72" className="w-9 h-11 mb-1" aria-hidden="true">
                <rect x="14" y="60" width="32" height="8" rx="2" fill="#b8a67e" />
                <rect x="20" y="50" width="20" height="11" rx="2" fill="#d9c49a" />
                <polygon points="27,18 33,18 36,50 24,50" fill="#e8dcc0" />
                <polygon points="23,16 37,16 34,20 26,20" fill="#c9b896" />
                <ellipse cx="30" cy="10" rx="4.5" ry="7" fill="#f2b705" />
              </svg>

              <div className="font-display font-extrabold text-[0.95rem] sm:text-[1.1rem] leading-tight text-[#2a1c10]">
                MONOPOLY PARTY!
              </div>
              <div className="text-[11px] font-bold text-[#6b5138] tracking-wider uppercase">
                Pasar Malam 2D
              </div>

              {/* Wooden Dice Tray Readout */}
              <div className="mt-2 px-3 py-1.5 rounded-xl bg-[#2e9e6b] border-[3px] border-[#5f3c1a] shadow flex items-center gap-2">
                {(gameState.lastDice ?? [3, 5]).map((val, i) => (
                  <span
                    key={i}
                    className="w-7 h-7 rounded-md bg-[#fffdf6] border border-[#d9c49a] font-display font-extrabold text-[1rem] grid place-items-center tabular-nums"
                    style={{ color: val === 1 ? '#c94c3a' : '#2a1c10' }}
                  >
                    {val}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-2 text-[11px] font-bold text-[#6b5138]">
              WebGL nonaktif · Ketuk petak mana saja untuk detail
            </div>
          </div>

          {/* 40 Clickable Cream Cardboard Tiles */}
          {BOARD_TILES.map((tile) => {
            const { col, row } = getTileGridCell(tile.index);
            const prop = gameState.properties[tile.index];
            const owner = prop?.ownerId
              ? gameState.players.find((p) => p.id === prop.ownerId)
              : null;
            const pawnsHere = gameState.players.filter(
              (p) => !p.bankrupt && p.position === tile.index
            );
            const isCorner =
              tile.type === 'go' ||
              tile.type === 'jail' ||
              tile.type === 'freeParking' ||
              tile.type === 'goToJail';
            const stripColor = tile.group
              ? GROUP_COLORS[tile.group]
              : tile.type === 'transport'
              ? '#33415e'
              : tile.type === 'utility'
              ? '#12907f'
              : null;

            return (
              <button
                key={tile.index}
                type="button"
                onClick={() => onSelectTile(tile.index)}
                title={`${tile.name}${tile.price ? ` (${formatRupiah(tile.price)})` : ''}`}
                style={{
                  gridColumn: col,
                  gridRow: row,
                  backgroundColor: prop?.mortgaged
                    ? '#d6d0c4'
                    : isCorner
                    ? '#ffedb8'
                    : '#fff8e6',
                }}
                className="relative flex flex-col items-center justify-between p-[2px] text-[#2a1c10] hover:brightness-95 overflow-hidden cursor-pointer border-0 min-h-0"
              >
                {stripColor && (
                  <span
                    className="w-full h-[20%] shrink-0 rounded-[2px]"
                    style={{ backgroundColor: stripColor }}
                  />
                )}

                <span
                  className={`font-display font-extrabold leading-[1.02] text-center truncate w-full px-0.5 ${
                    isCorner ? 'text-[8px] sm:text-[10px] text-[#a83a2b]' : 'text-[7px] sm:text-[9px]'
                  }`}
                >
                  {tile.shortName}
                </span>

                {tile.price && (
                  <span className="text-[6.5px] sm:text-[8px] font-bold text-[#6b5138] tabular-nums leading-none">
                    {tile.price}K
                  </span>
                )}

                {/* Ownership strip & Joglo house pips */}
                {owner && (
                  <div className="flex items-center gap-[2px] w-full justify-center pb-[1px]">
                    <span
                      className="w-2.5 h-1.5 rounded-sm shrink-0"
                      style={{ backgroundColor: owner.color }}
                    />
                    {prop.houses > 0 && (
                      <span
                        className="text-[7px] font-extrabold leading-none px-0.5 rounded"
                        style={{
                          backgroundColor: prop.houses === 5 ? '#c94c3a' : '#2e9e6b',
                          color: '#fff',
                        }}
                      >
                        {prop.houses === 5 ? 'H' : prop.houses}
                      </span>
                    )}
                  </div>
                )}

                {/* Live Player Tokens on Tile */}
                {pawnsHere.length > 0 && (
                  <div className="absolute inset-0 flex items-center justify-center flex-wrap gap-0.5 p-0.5 pointer-events-none">
                    {pawnsHere.map((p) => {
                      const isTurn = currentPlayer?.id === p.id;
                      return (
                        <span
                          key={p.id}
                          className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#fff3d6] p-[1px] shadow-md flex items-center justify-center"
                          style={{
                            border: `2px solid ${p.color}`,
                            boxShadow: isTurn ? '0 0 0 2px #f2b705' : undefined,
                          }}
                        >
                          <CharacterAvatar pawnId={p.pawn} />
                        </span>
                      );
                    })}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
