import { describe, expect, it } from 'vitest'
import { nextRandom } from './rng'

describe('nextRandom', () => {
  it('is deterministic for the same seed state', () => {
    const a = { rng: 42 }
    const b = { rng: 42 }
    expect([nextRandom(a), nextRandom(a)]).toEqual([
      nextRandom(b),
      nextRandom(b),
    ])
  })

  it('returns values in [0, 1)', () => {
    const s = { rng: 1 }
    for (let i = 0; i < 1000; i++) {
      const v = nextRandom(s)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })

  it('advances the state so successive draws differ', () => {
    const s = { rng: 42 }
    const first = nextRandom(s)
    expect(s.rng).not.toBe(42)
    expect(nextRandom(s)).not.toBe(first)
  })
})
