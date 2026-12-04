import { describe, expect, it } from 'vitest'
import { buildChartData, CLASSES, formatDuration, log10Factorial } from './complexity'

describe('complexity', () => {
  it('log10Factorial matches direct computation', () => {
    expect(log10Factorial(10)).toBeCloseTo(Math.log10(3628800), 9)
    // スターリング近似への切り替わり付近で連続している
    expect(log10Factorial(171) - log10Factorial(170)).toBeCloseTo(Math.log10(171), 3)
  })

  it('log10Ops agrees with ops', () => {
    for (const c of CLASSES) {
      expect(c.log10Ops(20)).toBeCloseTo(Math.log10(c.ops(20)), 6)
    }
  })

  it('formats durations', () => {
    expect(formatDuration(8, 1e8, 'en').text).toBe('1.00 s')
    expect(formatDuration(0, 1e8, 'ja').text).toContain('ns')
    expect(formatDuration(30, 1e8, 'ja').beyondUniverse).toBe(true)
  })

  it('builds chart data', () => {
    const d = buildChartData(10)
    expect(d[0].n).toBe(2)
    expect(d[d.length - 1].onfact).toBe(3628800)
  })
})
