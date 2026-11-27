export function nextRandom(state: number): { value: number; nextState: number } {
  let t = (state + 0x6d2b79f5) | 0;
  const nextState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

export function rollDicePair(rngState: number): { dice: [number, number]; nextState: number } {
  const r1 = nextRandom(rngState);
  const r2 = nextRandom(r1.nextState);
  const d1 = Math.floor(r1.value * 6) + 1;
  const d2 = Math.floor(r2.value * 6) + 1;
  return { dice: [d1, d2], nextState: r2.nextState };
}

export function shuffleArray<T>(items: readonly T[], rngState: number): { items: T[]; nextState: number } {
  const copy = [...items];
  let state = rngState;
  for (let i = copy.length - 1; i > 0; i--) {
    const r = nextRandom(state);
    state = r.nextState;
    const j = Math.floor(r.value * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return { items: copy, nextState: state };
}
