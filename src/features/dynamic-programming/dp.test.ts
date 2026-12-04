import { describe, expect, it } from 'vitest'
import { editDistanceDP, fibCallsMemo, fibCallsNaive, fibTree, knapsackDP, lcsDP } from './dp'

describe('edit distance', () => {
  it('kitten -> sitting = 3', () => {
    const r = editDistanceDP('kitten', 'sitting')
    expect(r.value).toBe(3)
    expect(r.ops.filter((o) => o.kind !== 'match')).toHaveLength(3)
  })
  it('handles empty strings and identical strings', () => {
    expect(editDistanceDP('', 'abc').value).toBe(3)
    expect(editDistanceDP('abc', '').value).toBe(3)
    expect(editDistanceDP('', '').value).toBe(0)
    expect(editDistanceDP('same', 'same').value).toBe(0)
  })
  it('traceback ends at the origin', () => {
    const r = editDistanceDP('horse', 'ros')
    expect(r.value).toBe(3)
    const p = r.steps[r.steps.length - 1].path
    expect(p[p.length - 1]).toEqual({ r: 0, c: 0 })
  })
})

describe('LCS', () => {
  it('ABCBDAB / BDCABA has length 4', () => {
    const r = lcsDP('ABCBDAB', 'BDCABA')
    expect(r.value).toBe(4)
    expect(r.subsequence).toHaveLength(4)
  })
  it('subsequence is a subsequence of both', () => {
    const isSub = (s: string, t: string) => {
      let k = 0
      for (const ch of t) if (ch === s[k]) k++
      return k === s.length
    }
    const r = lcsDP('AGGTAB', 'GXTXAYB')
    expect(r.subsequence).toBe('GTAB')
    expect(isSub(r.subsequence, 'AGGTAB')).toBe(true)
    expect(isSub(r.subsequence, 'GXTXAYB')).toBe(true)
  })
  it('no common characters', () => {
    expect(lcsDP('abc', 'xyz').value).toBe(0)
  })
})

describe('knapsack', () => {
  it('classic example', () => {
    const items = [
      { weight: 1, value: 1 },
      { weight: 3, value: 4 },
      { weight: 4, value: 5 },
      { weight: 5, value: 7 },
    ]
    const r = knapsackDP(items, 7)
    expect(r.value).toBe(9)
    const w = r.chosen.reduce((s, k) => s + items[k].weight, 0)
    const v = r.chosen.reduce((s, k) => s + items[k].value, 0)
    expect(w).toBeLessThanOrEqual(7)
    expect(v).toBe(9)
  })
  it('nothing fits', () => {
    const r = knapsackDP([{ weight: 5, value: 10 }], 3)
    expect(r.value).toBe(0)
    expect(r.chosen).toEqual([])
  })
  it('every cell after init has a fill step', () => {
    const r = knapsackDP([{ weight: 2, value: 3 }], 4)
    expect(r.fillStep.flat().every((s) => s >= 0)).toBe(true)
  })
})

describe('fibonacci', () => {
  it('call counts', () => {
    expect(fibCallsNaive(10)).toBe(177)
    expect(fibCallsMemo(10)).toBe(19)
    expect(fibCallsNaive(30)).toBeGreaterThan(2_000_000)
    expect(fibCallsMemo(30)).toBe(59)
  })
  it('tree sizes match call counts', () => {
    for (const n of [2, 5, 7]) {
      expect(fibTree(n, false)).toHaveLength(fibCallsNaive(n))
      expect(fibTree(n, true)).toHaveLength(fibCallsMemo(n))
    }
  })
})
