import { describe, expect, it } from 'vitest'
import {
  D_K,
  HEADS,
  MAX_TOKENS,
  averageWeights,
  computeAll,
  computeHead,
  embedTokens,
  entropy,
  getHead,
  headStats,
  softmax,
  tokenize,
} from './attention'

const SENTENCE = 'the cat sat on the mat because the cat was tired'
const x = embedTokens(tokenize(SENTENCE))
const base = { causal: false, scale: true, sharpness: 1 }

describe('softmax', () => {
  it('合計が 1 で、大きな値でもあふれない', () => {
    const p = softmax([1000, 1001, 999])
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12)
    expect(p.every(Number.isFinite)).toBe(true)
  })
  it('-Infinity は重み 0', () => {
    expect(softmax([0, -Infinity])).toEqual([1, 0])
  })
})

describe('tokenize', () => {
  it('空白で区切り、上限で切る', () => {
    expect(tokenize('  a  b\tc ')).toEqual(['a', 'b', 'c'])
    expect(tokenize(Array.from({ length: 40 }, (_, i) => `w${i}`).join(' '))).toHaveLength(MAX_TOKENS)
  })
})

describe('attention weights', () => {
  it('どのヘッド・設定でも各行の合計が 1', () => {
    for (const causal of [false, true]) {
      for (const scale of [false, true]) {
        const all = computeAll(x, { causal, scale, sharpness: 1 })
        for (const h of HEADS) {
          for (const row of all[h.id].weights) {
            expect(row.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10)
          }
        }
      }
    }
    const avg = averageWeights(Object.values(computeAll(x, base)))
    for (const row of avg) expect(row.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10)
  })

  it('因果マスクでは対角より上の重みがちょうど 0', () => {
    const all = computeAll(x, { ...base, causal: true })
    for (const h of HEADS) {
      all[h.id].weights.forEach((row, i) => row.forEach((w, j) => j > i && expect(w).toBe(0)))
    }
  })

  it('Q, K, V は d_k 次元', () => {
    const r = computeHead(x, getHead('rand1'), base)
    expect(r.q[0]).toHaveLength(D_K)
    expect(r.output[0]).toHaveLength(D_K)
  })

  it('同じ入力なら同じ結果', () => {
    const a = computeAll(embedTokens(tokenize(SENTENCE)), base)
    const b = computeAll(embedTokens(tokenize(SENTENCE)), base)
    expect(a).toEqual(b)
  })
})

describe('designed heads', () => {
  for (const causal of [false, true]) {
    it(`previous-token ヘッドは i≥1 で i-1 に最大の重み (causal=${causal})`, () => {
      const { weights } = computeHead(x, getHead('prev'), { ...base, causal })
      for (let i = 1; i < weights.length; i++) {
        expect(weights[i].indexOf(Math.max(...weights[i]))).toBe(i - 1)
      }
    })

    it(`first-token ヘッドは先頭に最大の重み (causal=${causal})`, () => {
      const { weights } = computeHead(x, getHead('bos'), { ...base, causal })
      for (let i = 1; i < weights.length; i++) {
        expect(weights[i].indexOf(Math.max(...weights[i]))).toBe(0)
      }
    })
  }

  it('duplicate ヘッドは同じトークンに、違うトークンより大きな重みを置く', () => {
    const tokens = tokenize(SENTENCE)
    const { weights } = computeHead(x, getHead('dup'), { ...base, causal: true })
    for (let i = 0; i < tokens.length; i++) {
      const earlier = tokens.findIndex((t, j) => j < i && t === tokens[i])
      if (earlier < 0) continue
      for (let j = 0; j <= i; j++) {
        if (tokens[j] !== tokens[i]) expect(weights[i][earlier]).toBeGreaterThan(weights[i][j])
      }
    }
  })

  it('window ヘッドは自分に近いほど重みが大きい', () => {
    const { weights } = computeHead(x, getHead('window'), base)
    const i = 5
    expect(weights[i][i]).toBeGreaterThan(weights[i][i + 3])
    expect(weights[i][i]).toBeGreaterThan(weights[i][i - 4])
  })

  it('sharpness を上げると鋭くなる', () => {
    const lo = headStats(computeHead(x, getHead('window'), { ...base, sharpness: 0.5 }).weights)
    const hi = headStats(computeHead(x, getHead('window'), { ...base, sharpness: 2 }).weights)
    expect(hi.meanMax).toBeGreaterThan(lo.meanMax)
  })
})

describe('1/√d_k スケーリング', () => {
  it('random ヘッドではスケールすると最大重みが下がり、エントロピーが上がる', () => {
    for (const id of ['rand1', 'rand2'] as const) {
      const on = headStats(computeHead(x, getHead(id), { ...base, scale: true }).weights)
      const off = headStats(computeHead(x, getHead(id), { ...base, scale: false }).weights)
      expect(on.meanMax).toBeLessThan(off.meanMax)
      expect(on.meanEntropy).toBeGreaterThan(off.meanEntropy)
    }
  })
  it('エントロピーは一様分布で最大 ln n', () => {
    expect(entropy([0.25, 0.25, 0.25, 0.25])).toBeCloseTo(Math.log(4), 12)
  })
})
