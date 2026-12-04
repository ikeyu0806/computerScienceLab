import type { Lang, Localized } from '../../i18n'

export type ComplexityId = 'o1' | 'ologn' | 'on' | 'onlogn' | 'on2' | 'o2n' | 'onfact'

export interface ComplexityClass {
  id: ComplexityId
  label: string
  /** 折れ線の色と破線パターン（色だけに頼らないため線種も変える） */
  color: string
  dash?: string
  /** 実用上どこまでの n で動くかの目安 */
  limit: Localized
  examples: Localized
  /** n に対する演算回数 */
  ops: (n: number) => number
  /** 演算回数の常用対数（n が巨大でもオーバーフローしないように） */
  log10Ops: (n: number) => number
}

const log2 = (n: number) => Math.max(1, Math.log2(n))

/** log10(n!)。小さい n は厳密に、大きい n はスターリングの近似で求める */
export function log10Factorial(n: number): number {
  if (n < 2) return 0
  if (n <= 170) {
    let s = 0
    for (let k = 2; k <= n; k++) s += Math.log10(k)
    return s
  }
  return n * Math.log10(n / Math.E) + 0.5 * Math.log10(2 * Math.PI * n)
}

function factorial(n: number): number {
  let r = 1
  for (let k = 2; k <= n; k++) r *= k
  return r
}

export const CLASSES: ComplexityClass[] = [
  {
    id: 'o1',
    label: 'O(1)',
    color: '#16a34a',
    dash: undefined,
    limit: { ja: 'どんな n でも一定', en: 'Constant for any n' },
    examples: {
      ja: '配列の添字アクセス、ハッシュテーブルの検索（平均）、スタックの push / pop',
      en: 'Array indexing, hash table lookup (average), stack push / pop',
    },
    ops: () => 1,
    log10Ops: () => 0,
  },
  {
    id: 'ologn',
    label: 'O(log n)',
    color: '#0891b2',
    dash: '6 3',
    limit: { ja: 'n が 10 億でも約 30 回', en: 'About 30 steps even for n = 10⁹' },
    examples: {
      ja: '二分探索、平衡二分探索木（B 木・赤黒木）の検索',
      en: 'Binary search, lookups in balanced search trees (B-tree, red-black tree)',
    },
    ops: (n) => log2(n),
    log10Ops: (n) => Math.log10(log2(n)),
  },
  {
    id: 'on',
    label: 'O(n)',
    color: '#2563eb',
    dash: '2 3',
    limit: { ja: 'n = 10⁸ 程度まで（1 秒）', en: 'Up to about n = 10⁸ (1 s)' },
    examples: {
      ja: '配列の線形探索、最大値の探索、リストの走査',
      en: 'Linear search, finding the maximum, traversing a list',
    },
    ops: (n) => n,
    log10Ops: (n) => Math.log10(n),
  },
  {
    id: 'onlogn',
    label: 'O(n log n)',
    color: '#9333ea',
    dash: '10 3 2 3',
    limit: { ja: 'n = 10⁷ 程度まで', en: 'Up to about n = 10⁷' },
    examples: {
      ja: 'マージソート、ヒープソート、クイックソート（平均）',
      en: 'Merge sort, heap sort, quick sort (average)',
    },
    ops: (n) => n * log2(n),
    log10Ops: (n) => Math.log10(n) + Math.log10(log2(n)),
  },
  {
    id: 'on2',
    label: 'O(n²)',
    color: '#d97706',
    dash: '12 4',
    limit: { ja: 'n = 10⁴ 程度まで', en: 'Up to about n = 10⁴' },
    examples: {
      ja: 'バブル・挿入・選択ソート、二重ループで全ペアを調べる処理',
      en: 'Bubble / insertion / selection sort, checking every pair with nested loops',
    },
    ops: (n) => n * n,
    log10Ops: (n) => 2 * Math.log10(n),
  },
  {
    id: 'o2n',
    label: 'O(2ⁿ)',
    color: '#dc2626',
    dash: '4 2 1 2',
    limit: { ja: 'n = 30 程度まで', en: 'Up to about n = 30' },
    examples: {
      ja: '部分集合の全列挙、素朴な再帰によるフィボナッチ数の計算',
      en: 'Enumerating all subsets, naive recursive Fibonacci',
    },
    ops: (n) => Math.pow(2, n),
    log10Ops: (n) => n * Math.log10(2),
  },
  {
    id: 'onfact',
    label: 'O(n!)',
    color: '#be185d',
    dash: '1 3',
    limit: { ja: 'n = 11 程度まで', en: 'Up to about n = 11' },
    examples: {
      ja: '全順列の列挙、巡回セールスマン問題の総当たり',
      en: 'Enumerating all permutations, brute-force traveling salesman',
    },
    ops: factorial,
    log10Ops: log10Factorial,
  },
]

/** 年 → 秒 */
const YEAR = 31_557_600
const UNIVERSE_AGE_YEARS = 1.38e10

export interface Duration {
  text: string
  /** 宇宙の年齢より長いか */
  beyondUniverse: boolean
}

function num(x: number): string {
  if (x >= 100) return Math.round(x).toLocaleString('en-US')
  if (x >= 10) return x.toFixed(1)
  return x.toFixed(2)
}

/** 10^exp を「1.2×10^k」の形に。lang に関わらず同じ表記 */
export function formatSci(log10: number): string {
  if (log10 < 6) return Math.round(Math.pow(10, log10)).toLocaleString('en-US')
  const exp = Math.floor(log10)
  const mantissa = Math.pow(10, log10 - exp)
  return `${mantissa.toFixed(1)}×10^${exp}`
}

/** 演算回数（常用対数）と 1 秒あたりの演算数から、読みやすい所要時間を作る */
export function formatDuration(log10Ops: number, opsPerSec: number, lang: Lang): Duration {
  const ja = lang === 'ja'
  const log10Sec = log10Ops - Math.log10(opsPerSec)
  const log10Years = log10Sec - Math.log10(YEAR)
  const beyondUniverse = log10Years > Math.log10(UNIVERSE_AGE_YEARS)

  if (log10Years > 1) {
    // 10 年以上
    if (log10Years < 4) return { text: `${num(Math.pow(10, log10Years))} ${ja ? '年' : 'years'}`, beyondUniverse }
    if (ja) {
      if (log10Years < 8) return { text: `${num(Math.pow(10, log10Years - 4))} 万年`, beyondUniverse }
      if (log10Years < 12) return { text: `${num(Math.pow(10, log10Years - 8))} 億年`, beyondUniverse }
      if (log10Years < 16) return { text: `${num(Math.pow(10, log10Years - 12))} 兆年`, beyondUniverse }
    } else {
      if (log10Years < 6) return { text: `${num(Math.pow(10, log10Years - 3))} thousand years`, beyondUniverse }
      if (log10Years < 9) return { text: `${num(Math.pow(10, log10Years - 6))} million years`, beyondUniverse }
      if (log10Years < 12) return { text: `${num(Math.pow(10, log10Years - 9))} billion years`, beyondUniverse }
    }
    return { text: `${formatSci(log10Years)} ${ja ? '年' : 'years'}`, beyondUniverse }
  }

  const sec = Math.pow(10, log10Sec)
  const units: [number, string, string][] = [
    [1e-6, 'ns', 'ns'],
    [1e-3, 'μs', 'μs'],
    [1, 'ms', 'ms'],
    [60, ja ? '秒' : 's', ja ? '秒' : 's'],
    [3600, ja ? '分' : 'min', ja ? '分' : 'min'],
    [86400, ja ? '時間' : 'h', ja ? '時間' : 'h'],
    [86400 * 365.25, ja ? '日' : 'days', ja ? '日' : 'days'],
  ]
  const divisors = [1e-9, 1e-6, 1e-3, 1, 60, 3600, 86400]
  for (let i = 0; i < units.length; i++) {
    if (sec < units[i][0]) return { text: `${num(sec / divisors[i])} ${units[i][1]}`, beyondUniverse }
  }
  return { text: `${num(sec / YEAR)} ${ja ? '年' : 'years'}`, beyondUniverse }
}

export interface ChartPoint {
  n: number
  o1: number
  ologn: number
  on: number
  onlogn: number
  on2: number
  o2n: number
  onfact: number
}

/** n = 2..maxN の各点の演算回数。n! は 170 を超えると Infinity になるため呼び出し側で n を制限する */
export function buildChartData(maxN: number): ChartPoint[] {
  const out: ChartPoint[] = []
  for (let n = 2; n <= maxN; n++) {
    out.push({
      n,
      o1: 1,
      ologn: log2(n),
      on: n,
      onlogn: n * log2(n),
      on2: n * n,
      o2n: Math.pow(2, n),
      onfact: factorial(n),
    })
  }
  return out
}
