import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROSTER,
  createDefaultRoster,
  loadLobbyPrefs,
  sanitizeRosterPawns,
  saveLobbyPrefs,
} from '../src/client/store/lobbyPrefs';

function createMemoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      data.set(k, v);
    },
  };
}

describe('Lobby preferences persistence & anti-duplicate', () => {
  it('returns neutral defaults on first visit (empty storage)', () => {
    const store = createMemoryStorage();
    const prefs = loadLobbyPrefs(store);
    expect(prefs.mode).toBe('solo');
    expect(prefs.playerCount).toBe(4);
    expect(prefs.roster.map((r) => r.name)).toEqual(DEFAULT_ROSTER.map((d) => d.name));
    expect(new Set(prefs.roster.map((r) => r.pawn)).size).toBe(4);
  });

  it('persists and restores player names, pawns, mode, and player count', () => {
    const store = createMemoryStorage();
    const roster = createDefaultRoster();
    roster[0].name = 'Andra';
    roster[0].pawn = 'becak';
    roster[1].name = 'Nadia';
    roster[1].pawn = 'orangutan';

    saveLobbyPrefs({ mode: 'pass_and_play', playerCount: 3, fastMode: true, roster }, store);
    const restored = loadLobbyPrefs(store);

    expect(restored.mode).toBe('pass_and_play');
    expect(restored.playerCount).toBe(3);
    expect(restored.fastMode).toBe(true);
    expect(restored.roster[0].name).toBe('Andra');
    expect(restored.roster[0].pawn).toBe('becak');
    expect(restored.roster[1].name).toBe('Nadia');
    expect(restored.roster[1].pawn).toBe('orangutan');
    expect(new Set(restored.roster.map((r) => r.pawn)).size).toBe(4);
  });

  it('enforces anti-duplicate pawns if stored roster contains duplicates', () => {
    const dup = createDefaultRoster();
    dup[0].pawn = 'garuda';
    dup[1].pawn = 'garuda';
    dup[2].pawn = 'garuda';
    const clean = sanitizeRosterPawns(dup);
    expect(new Set(clean.map((s) => s.pawn)).size).toBe(4);
    expect(clean[0].pawn).toBe('garuda');
  });
});
