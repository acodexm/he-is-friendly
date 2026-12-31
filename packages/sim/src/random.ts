import type { Match } from '@friendly/protocol'

// Mulberry32. Everything needed to continue a replay lives in the snapshot.
export function next(m: Pick<Match, 'random'>) {
  let n = (m.random = (m.random + 0x6d2b79f5) >>> 0)
  n = Math.imul(n ^ (n >>> 15), n | 1)
  n ^= n + Math.imul(n ^ (n >>> 7), n | 61)
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296
}
export function shuffled<T>(m: Pick<Match, 'random'>, list: readonly T[]): T[] {
  const result = [...list]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(next(m) * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
