import { PLAYER_COLORS } from '@shared/data/boardIndonesia';
import type { BotDifficulty, LobbySeatConfig, PawnId } from '@shared/types/game';
import { PAWN_ASSETS } from '../assets/manifest';

export type LobbyTabMode = 'solo' | 'pass_and_play' | 'online';

export interface SavedLobbyPrefs {
  mode: LobbyTabMode;
  playerCount: 2 | 3 | 4;
  fastMode: boolean;
  roster: Array<{
    name: string;
    pawn: PawnId;
    botDifficulty: BotDifficulty;
  }>;
}

const LOBBY_PREFS_KEY = 'monopoly_party_lobby_prefs_v1';

export const DEFAULT_ROSTER: readonly { name: string; pawn: PawnId }[] = [
  { name: 'Rani', pawn: 'ondel' },
  { name: 'Bimo', pawn: 'bakso' },
  { name: 'Sari', pawn: 'garuda' },
  { name: 'Dimas', pawn: 'komodo' },
];

const VALID_PAWN_IDS: readonly PawnId[] = PAWN_ASSETS.map((p) => p.id);

function isValidPawnId(val: unknown): val is PawnId {
  return typeof val === 'string' && (VALID_PAWN_IDS as readonly string[]).includes(val);
}

/**
 * Guarantees every seat has a valid, unique PawnId so anti-duplicate holds even
 * if stored preferences were tampered with or partially corrupted.
 */
export function sanitizeRosterPawns(seats: LobbySeatConfig[]): LobbySeatConfig[] {
  const used = new Set<PawnId>();
  return seats.map((seat, idx) => {
    let pawn: PawnId = isValidPawnId(seat.pawn) ? seat.pawn : DEFAULT_ROSTER[idx % DEFAULT_ROSTER.length].pawn;
    if (used.has(pawn)) {
      const free = VALID_PAWN_IDS.find((id) => !used.has(id));
      if (free) pawn = free;
    }
    used.add(pawn);
    return {
      ...seat,
      pawn,
      color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
    };
  });
}

export function createDefaultRoster(): LobbySeatConfig[] {
  return DEFAULT_ROSTER.map((entry, idx) => ({
    id: `p${idx + 1}`,
    name: entry.name,
    pawn: entry.pawn,
    color: PLAYER_COLORS[idx],
    isBot: idx > 0,
    botDifficulty: idx % 2 === 1 ? 'pintar' : 'santai',
    connected: true,
  }));
}

export function loadLobbyPrefs(storage?: Pick<Storage, 'getItem'>): {
  mode: LobbyTabMode;
  playerCount: 2 | 3 | 4;
  fastMode: boolean;
  roster: LobbySeatConfig[];
} {
  const fallback = {
    mode: 'solo' as LobbyTabMode,
    playerCount: 4 as 2 | 3 | 4,
    fastMode: false,
    roster: createDefaultRoster(),
  };

  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!store) return fallback;
    const raw = store.getItem(LOBBY_PREFS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SavedLobbyPrefs>;

    const mode: LobbyTabMode =
      parsed.mode === 'solo' || parsed.mode === 'pass_and_play' || parsed.mode === 'online'
        ? parsed.mode
        : fallback.mode;

    const playerCount: 2 | 3 | 4 =
      parsed.playerCount === 2 || parsed.playerCount === 3 || parsed.playerCount === 4
        ? parsed.playerCount
        : fallback.playerCount;

    const fastMode = typeof parsed.fastMode === 'boolean' ? parsed.fastMode : fallback.fastMode;

    const baseRoster = createDefaultRoster();
    const rawRoster = Array.isArray(parsed.roster) ? parsed.roster : [];
    const hydrated = baseRoster.map((def, idx) => {
      const saved = rawRoster[idx];
      if (!saved || typeof saved !== 'object') return def;
      const name = typeof saved.name === 'string' && saved.name.trim().length > 0 ? saved.name.slice(0, 18) : def.name;
      const pawn = isValidPawnId(saved.pawn) ? saved.pawn : def.pawn;
      const botDifficulty: BotDifficulty =
        saved.botDifficulty === 'santai' || saved.botDifficulty === 'pintar'
          ? saved.botDifficulty
          : def.botDifficulty;
      return {
        ...def,
        name,
        pawn,
        botDifficulty,
      };
    });

    return {
      mode,
      playerCount,
      fastMode,
      roster: sanitizeRosterPawns(hydrated),
    };
  } catch {
    return fallback;
  }
}

export function saveLobbyPrefs(
  prefs: {
    mode: LobbyTabMode;
    playerCount: 2 | 3 | 4;
    fastMode: boolean;
    roster: LobbySeatConfig[];
  },
  storage?: Pick<Storage, 'setItem'>
): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!store) return;
    const payload: SavedLobbyPrefs = {
      mode: prefs.mode,
      playerCount: prefs.playerCount,
      fastMode: prefs.fastMode,
      roster: prefs.roster.slice(0, 4).map((s) => ({
        name: s.name,
        pawn: s.pawn,
        botDifficulty: s.botDifficulty,
      })),
    };
    store.setItem(LOBBY_PREFS_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors (private browsing / quota)
  }
}
