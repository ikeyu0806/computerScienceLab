import { describe, expect, it } from 'vitest'
import { ALGORITHM_IDS, makeInput, runSort } from './algorithms'

/** 再現可能な乱数 */
function lcg(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const sortedCopy = (a: number[]) => [...a].sort((x, y) => x - y)

describe.each(ALGORITHM_IDS)('%s sort', (id) => {
  const inputs: number[][] = [
    [],
    [1],
    [2, 1],
    [3, 3, 1, 2, 1],
    ...[8, 17, 33, 64].flatMap((n, k) => [
      makeInput(n, 'shuffle', lcg(k + 1)),
      makeInput(n, 'nearly', lcg(k + 10)),
      makeInput(n, 'reversed'),
    ]),
  ]

  it('produces a sorted final array without mutating the input', () => {
    for (const input of inputs) {
      const copy = [...input]
      const steps = runSort(id, input)
      expect(input).toEqual(copy)
      expect(steps[steps.length - 1].array).toEqual(sortedCopy(input))
      expect(steps[steps.length - 1].sorted).toHaveLength(input.length)
    }
  })

  it('has consistent steps and counters', () => {
    for (const input of inputs) {
      const steps = runSort(id, input)
      expect(steps[0].array).toEqual(input)
      expect(steps[0].comparisons).toBe(0)
      expect(steps[0].writes).toBe(0)
      let compareSteps = 0
      for (let i = 0; i < steps.length; i++) {
        const s = steps[i]
        expect(s.array).toHaveLength(input.length)
        // マージソートは補助配列を使うため、途中の配列は置換とは限らない
        if (id !== 'merge') expect(sortedCopy(s.array)).toEqual(sortedCopy(input))
        if (i > 0) {
          const p = steps[i - 1]
          expect(s.comparisons - p.comparisons).toBeGreaterThanOrEqual(0)
          expect(s.writes - p.writes).toBeGreaterThanOrEqual(0)
          if (s.compared.length > 0) {
            compareSteps++
            expect(s.comparisons - p.comparisons).toBe(1)
          } else {
            expect(s.comparisons).toBe(p.comparisons)
          }
          // 書き込みが起きていないステップでは配列が変わらない
          if (s.writes === p.writes) expect(s.array).toEqual(p.array)
        }
      }
      expect(steps[steps.length - 1].comparisons).toBe(compareSteps)
    }
  })
})

describe('makeInput', () => {
  it('returns a permutation of 1..n', () => {
    for (const preset of ['shuffle', 'nearly', 'reversed'] as const) {
      expect(sortedCopy(makeInput(20, preset))).toEqual(Array.from({ length: 20 }, (_, i) => i + 1))
    }
  })
})
