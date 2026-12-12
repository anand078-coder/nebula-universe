/**
 * Deterministic Mulberry32 PRNG for reproducible procedural universe generation.
 */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Approximate zero-mean Gaussian sample in roughly [-1, 1] using Irwin-Hall sum.
 */
export function gaussianRandom(rand: () => number): number {
  return (rand() + rand() + rand() - 1.5) / 1.5;
}
