/**
 * Seedable Pseudo-Random Number Generator (PRNG) using Mulberry32 algorithm.
 * Guarantees 100% deterministic and reproducible dataset generation.
 */

export class SeedablePRNG {
  private state: number;

  constructor(seed: number = 42) {
    this.state = seed >>> 0;
  }

  /**
   * Returns pseudo-random float in range [0, 1)
   */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * Returns pseudo-random integer in range [min, max] inclusive
   */
  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  /**
   * Returns pseudo-random float in range [min, max) with specified precision
   */
  nextFloat(min: number, max: number, decimals: number = 2): number {
    const val = this.next() * (max - min) + min;
    const factor = Math.pow(10, decimals);
    return Math.round(val * factor) / factor;
  }

  /**
   * Returns normally-distributed pseudo-random float (Box-Muller transform)
   */
  nextGaussian(mean: number = 7.9, stdDev: number = 0.85, min: number = 6.0, max: number = 9.95): number {
    let u = 0, v = 0;
    while (u === 0) u = this.next();
    while (v === 0) v = this.next();
    const num = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
    const val = mean + num * stdDev;
    const clamped = Math.min(max, Math.max(min, val));
    return Math.round(clamped * 100) / 100;
  }

  /**
   * Picks a random element from an array
   */
  pick<T>(array: T[]): T {
    const idx = this.nextInt(0, array.length - 1);
    return array[idx];
  }
}
