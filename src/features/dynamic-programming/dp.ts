/** 動的計画法のテーブルと、その埋め方・たどり方のステップ列を作る純粋関数。 */
import type { Localized } from '../../i18n'

export interface Cell {
  r: number
  c: number
}

export type Phase = 'init' | 'fill' | 'trace' | 'done'

export interface DPStep {
  phase: Phase
  /** 注目しているセル */
  cell: Cell | null
  /** そのセルの値を決めるのに参照するセル */
  deps: Cell[]
  /** 漸化式を実際の数値で書いた説明 */
  formula: Localized
  /** トレースバックでたどったセル（累積） */
  path: Cell[]
  /** ナップサックで選んだ品物の添字（累積） */
  chosen: number[]
}

export type EditOp = { kind: 'match' | 'sub' | 'del' | 'ins'; a?: string; b?: string }

export interface DPResult {
  rowLabels: string[]
  colLabels: string[]
  table: number[][]
  /** セルが表示されるステップ番号（初期化セルは 0、未使用は -1） */
  fillStep: number[][]
  steps: DPStep[]
  value: number
  chosen: number[]
  subsequence: string
  ops: EditOp[]
}

function makeTable(rows: number, cols: number): number[][] {
  return Array.from({ length: rows }, () => new Array<number>(cols).fill(0))
}
function makeFill(rows: number, cols: number): number[][] {
  return Array.from({ length: rows }, () => new Array<number>(cols).fill(-1))
}

/* ---------- 0/1 ナップサック ---------- */

export interface Item {
  weight: number
  value: number
}

export function knapsackDP(items: Item[], cap: number): DPResult {
  const n = items.length
  const table = makeTable(n + 1, cap + 1)
  const fillStep = makeFill(n + 1, cap + 1)
  const steps: DPStep[] = []
  for (let w = 0; w <= cap; w++) fillStep[0][w] = 0
  steps.push({
    phase: 'init',
    cell: null,
    deps: [],
    formula: {
      ja: '初期化：品物を1つも使わなければ価値は 0。dp[0][w] = 0',
      en: 'Initialisation: with no items the value is 0. dp[0][w] = 0',
    },
    path: [],
    chosen: [],
  })
  for (let i = 1; i <= n; i++) {
    const { weight: wt, value: val } = items[i - 1]
    for (let w = 0; w <= cap; w++) {
      const skip = table[i - 1][w]
      const deps: Cell[] = [{ r: i - 1, c: w }]
      let v = skip
      let formula: Localized
      if (w >= wt) {
        const take = table[i - 1][w - wt] + val
        deps.push({ r: i - 1, c: w - wt })
        v = Math.max(skip, take)
        formula = {
          ja: `dp[${i}][${w}] = max(入れない dp[${i - 1}][${w}] = ${skip}, 入れる dp[${i - 1}][${w - wt}] + 価値${val} = ${take}) = ${v}`,
          en: `dp[${i}][${w}] = max(skip dp[${i - 1}][${w}] = ${skip}, take dp[${i - 1}][${w - wt}] + value ${val} = ${take}) = ${v}`,
        }
      } else {
        formula = {
          ja: `品物${i}の重さ ${wt} > 容量 ${w} なので入れられない。dp[${i}][${w}] = dp[${i - 1}][${w}] = ${v}`,
          en: `Item ${i} weighs ${wt} > capacity ${w}, so it cannot be taken. dp[${i}][${w}] = dp[${i - 1}][${w}] = ${v}`,
        }
      }
      table[i][w] = v
      fillStep[i][w] = steps.length
      steps.push({ phase: 'fill', cell: { r: i, c: w }, deps, formula, path: [], chosen: [] })
    }
  }
  // トレースバック
  const path: Cell[] = []
  const chosen: number[] = []
  let w = cap
  for (let i = n; i >= 1; i--) {
    path.push({ r: i, c: w })
    const took = table[i][w] !== table[i - 1][w]
    let formula: Localized
    const here = w
    if (took) {
      chosen.push(i - 1)
      const wt = items[i - 1].weight
      formula = {
        ja: `dp[${i}][${here}] = ${table[i][here]} は dp[${i - 1}][${here}] = ${table[i - 1][here]} と異なる → 品物${i}（重さ${wt}）を選ぶ。容量 ${here} → ${here - wt}`,
        en: `dp[${i}][${here}] = ${table[i][here]} differs from dp[${i - 1}][${here}] = ${table[i - 1][here]} → take item ${i} (weight ${wt}). Capacity ${here} → ${here - wt}`,
      }
      w -= wt
    } else {
      formula = {
        ja: `dp[${i}][${here}] = ${table[i][here]} は dp[${i - 1}][${here}] と同じ → 品物${i}は選ばない`,
        en: `dp[${i}][${here}] = ${table[i][here]} equals dp[${i - 1}][${here}] → skip item ${i}`,
      }
    }
    steps.push({ phase: 'trace', cell: { r: i, c: here }, deps: [], formula, path: [...path], chosen: [...chosen] })
  }
  path.push({ r: 0, c: w })
  chosen.sort((a, b) => a - b)
  const value = table[n][cap]
  const list = chosen.map((k) => k + 1).join(', ')
  steps.push({
    phase: 'done',
    cell: { r: 0, c: w },
    deps: [],
    formula: {
      ja: `完了：最大価値 = ${value}。選んだ品物 = ${chosen.length ? list : 'なし'}`,
      en: `Done: maximum value = ${value}. Chosen items = ${chosen.length ? list : 'none'}`,
    },
    path: [...path],
    chosen: [...chosen],
  })
  return {
    rowLabels: ['0', ...items.map((it, k) => `${k + 1} (w${it.weight}, v${it.value})`)],
    colLabels: Array.from({ length: cap + 1 }, (_, k) => String(k)),
    table,
    fillStep,
    steps,
    value,
    chosen,
    subsequence: '',
    ops: [],
  }
}

/* ---------- 編集距離 ---------- */

export function editDistanceDP(aStr: string, bStr: string): DPResult {
  const a = Array.from(aStr)
  const b = Array.from(bStr)
  const m = a.length
  const n = b.length
  const table = makeTable(m + 1, n + 1)
  const fillStep = makeFill(m + 1, n + 1)
  const steps: DPStep[] = []
  for (let i = 0; i <= m; i++) {
    table[i][0] = i
    fillStep[i][0] = 0
  }
  for (let j = 0; j <= n; j++) {
    table[0][j] = j
    fillStep[0][j] = 0
  }
  steps.push({
    phase: 'init',
    cell: null,
    deps: [],
    formula: {
      ja: '初期化：空文字列との距離は文字数。dp[i][0] = i, dp[0][j] = j',
      en: 'Initialisation: distance to the empty string is the length. dp[i][0] = i, dp[0][j] = j',
    },
    path: [],
    chosen: [],
  })
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const up = table[i - 1][j]
      const left = table[i][j - 1]
      const diag = table[i - 1][j - 1]
      let v: number
      let deps: Cell[]
      let formula: Localized
      if (a[i - 1] === b[j - 1]) {
        v = diag
        deps = [{ r: i - 1, c: j - 1 }]
        formula = {
          ja: `'${a[i - 1]}' = '${b[j - 1]}' で一致 → dp[${i}][${j}] = dp[${i - 1}][${j - 1}] = ${v}`,
          en: `'${a[i - 1]}' = '${b[j - 1]}' match → dp[${i}][${j}] = dp[${i - 1}][${j - 1}] = ${v}`,
        }
      } else {
        v = 1 + Math.min(up, left, diag)
        deps = [
          { r: i - 1, c: j },
          { r: i, c: j - 1 },
          { r: i - 1, c: j - 1 },
        ]
        formula = {
          ja: `'${a[i - 1]}' ≠ '${b[j - 1]}' → dp[${i}][${j}] = 1 + min(削除 ${up}, 挿入 ${left}, 置換 ${diag}) = ${v}`,
          en: `'${a[i - 1]}' ≠ '${b[j - 1]}' → dp[${i}][${j}] = 1 + min(delete ${up}, insert ${left}, substitute ${diag}) = ${v}`,
        }
      }
      table[i][j] = v
      fillStep[i][j] = steps.length
      steps.push({ phase: 'fill', cell: { r: i, c: j }, deps, formula, path: [], chosen: [] })
    }
  }
  // トレースバック
  const path: Cell[] = [{ r: m, c: n }]
  const ops: EditOp[] = []
  let i = m
  let j = n
  while (i > 0 || j > 0) {
    const cur = table[i][j]
    const from = { i, j }
    let op: EditOp
    let text: Localized
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && cur === table[i - 1][j - 1]) {
      op = { kind: 'match', a: a[i - 1], b: b[j - 1] }
      text = { ja: `一致 '${a[i - 1]}'（斜め左上へ）`, en: `Match '${a[i - 1]}' (move diagonally)` }
      i--
      j--
    } else if (i > 0 && j > 0 && cur === table[i - 1][j - 1] + 1) {
      op = { kind: 'sub', a: a[i - 1], b: b[j - 1] }
      text = { ja: `置換 '${a[i - 1]}' → '${b[j - 1]}'（斜め左上へ）`, en: `Substitute '${a[i - 1]}' → '${b[j - 1]}' (move diagonally)` }
      i--
      j--
    } else if (i > 0 && cur === table[i - 1][j] + 1) {
      op = { kind: 'del', a: a[i - 1] }
      text = { ja: `削除 '${a[i - 1]}'（上へ）`, en: `Delete '${a[i - 1]}' (move up)` }
      i--
    } else {
      op = { kind: 'ins', b: b[j - 1] }
      text = { ja: `挿入 '${b[j - 1]}'（左へ）`, en: `Insert '${b[j - 1]}' (move left)` }
      j--
    }
    ops.push(op)
    path.push({ r: i, c: j })
    steps.push({
      phase: 'trace',
      cell: { r: i, c: j },
      deps: [],
      formula: {
        ja: `トレースバック dp[${from.i}][${from.j}] = ${cur}：${text.ja}`,
        en: `Traceback dp[${from.i}][${from.j}] = ${cur}: ${text.en}`,
      },
      path: [...path],
      chosen: [],
    })
  }
  ops.reverse()
  const value = table[m][n]
  steps.push({
    phase: 'done',
    cell: { r: 0, c: 0 },
    deps: [],
    formula: { ja: `完了：編集距離 = ${value}`, en: `Done: edit distance = ${value}` },
    path: [...path],
    chosen: [],
  })
  return { rowLabels: ['∅', ...a], colLabels: ['∅', ...b], table, fillStep, steps, value, chosen: [], subsequence: '', ops }
}

/* ---------- 最長共通部分列 (LCS) ---------- */

export function lcsDP(aStr: string, bStr: string): DPResult {
  const a = Array.from(aStr)
  const b = Array.from(bStr)
  const m = a.length
  const n = b.length
  const table = makeTable(m + 1, n + 1)
  const fillStep = makeFill(m + 1, n + 1)
  const steps: DPStep[] = []
  for (let i = 0; i <= m; i++) fillStep[i][0] = 0
  for (let j = 0; j <= n; j++) fillStep[0][j] = 0
  steps.push({
    phase: 'init',
    cell: null,
    deps: [],
    formula: {
      ja: '初期化：空文字列との共通部分列の長さは 0。dp[i][0] = dp[0][j] = 0',
      en: 'Initialisation: the common subsequence with an empty string has length 0. dp[i][0] = dp[0][j] = 0',
    },
    path: [],
    chosen: [],
  })
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      let v: number
      let deps: Cell[]
      let formula: Localized
      if (a[i - 1] === b[j - 1]) {
        v = table[i - 1][j - 1] + 1
        deps = [{ r: i - 1, c: j - 1 }]
        formula = {
          ja: `'${a[i - 1]}' = '${b[j - 1]}' で一致 → dp[${i}][${j}] = dp[${i - 1}][${j - 1}] + 1 = ${v}`,
          en: `'${a[i - 1]}' = '${b[j - 1]}' match → dp[${i}][${j}] = dp[${i - 1}][${j - 1}] + 1 = ${v}`,
        }
      } else {
        const up = table[i - 1][j]
        const left = table[i][j - 1]
        v = Math.max(up, left)
        deps = [
          { r: i - 1, c: j },
          { r: i, c: j - 1 },
        ]
        formula = {
          ja: `'${a[i - 1]}' ≠ '${b[j - 1]}' → dp[${i}][${j}] = max(上 ${up}, 左 ${left}) = ${v}`,
          en: `'${a[i - 1]}' ≠ '${b[j - 1]}' → dp[${i}][${j}] = max(up ${up}, left ${left}) = ${v}`,
        }
      }
      table[i][j] = v
      fillStep[i][j] = steps.length
      steps.push({ phase: 'fill', cell: { r: i, c: j }, deps, formula, path: [], chosen: [] })
    }
  }
  const path: Cell[] = [{ r: m, c: n }]
  const picked: string[] = []
  let i = m
  let j = n
  while (i > 0 && j > 0) {
    let text: Localized
    if (a[i - 1] === b[j - 1]) {
      picked.push(a[i - 1])
      text = {
        ja: `'${a[i - 1]}' が一致 → 共通部分列に採用して斜め左上へ`,
        en: `'${a[i - 1]}' matches → add it to the subsequence and move diagonally`,
      }
      i--
      j--
    } else if (table[i - 1][j] >= table[i][j - 1]) {
      text = { ja: `上 (${table[i - 1][j]}) ≥ 左 (${table[i][j - 1]}) → 上へ`, en: `up (${table[i - 1][j]}) ≥ left (${table[i][j - 1]}) → move up` }
      i--
    } else {
      text = { ja: `上 (${table[i - 1][j]}) < 左 (${table[i][j - 1]}) → 左へ`, en: `up (${table[i - 1][j]}) < left (${table[i][j - 1]}) → move left` }
      j--
    }
    path.push({ r: i, c: j })
    steps.push({
      phase: 'trace',
      cell: { r: i, c: j },
      deps: [],
      formula: { ja: `トレースバック：${text.ja}`, en: `Traceback: ${text.en}` },
      path: [...path],
      chosen: [],
    })
  }
  const subsequence = picked.reverse().join('')
  const value = table[m][n]
  steps.push({
    phase: 'done',
    cell: { r: i, c: j },
    deps: [],
    formula: {
      ja: `完了：LCS の長さ = ${value}${value > 0 ? `（"${subsequence}"）` : ''}`,
      en: `Done: LCS length = ${value}${value > 0 ? ` ("${subsequence}")` : ''}`,
    },
    path: [...path],
    chosen: [],
  })
  return { rowLabels: ['∅', ...a], colLabels: ['∅', ...b], table, fillStep, steps, value, chosen: [], subsequence, ops: [] }
}

/* ---------- フィボナッチ：素朴な再帰 vs メモ化 ---------- */

/** 素朴な再帰での fib(n) の呼び出し回数 */
export function fibCallsNaive(n: number): number {
  const c = [1, 1]
  for (let k = 2; k <= n; k++) c[k] = c[k - 1] + c[k - 2] + 1
  return c[Math.max(0, n)] ?? 1
}

/** メモ化再帰での fib(n) の呼び出し回数（メモ参照も1回と数える） */
export function fibCallsMemo(n: number): number {
  const memo = new Set<number>()
  let calls = 0
  const f = (k: number): void => {
    calls++
    if (memo.has(k)) return
    if (k >= 2) {
      f(k - 1)
      f(k - 2)
    }
    memo.add(k)
  }
  f(n)
  return calls
}

export interface FibNode {
  id: number
  n: number
  depth: number
  /** 葉を単位とした横位置 */
  x: number
  parent: number | null
  /** メモから答えを返した（再計算しなかった）呼び出し */
  cached: boolean
}

export function fibTree(n: number, memoized: boolean): FibNode[] {
  const nodes: FibNode[] = []
  const memo = new Set<number>()
  let leaf = 0
  const build = (k: number, depth: number, parent: number | null): number => {
    const id = nodes.length
    const node: FibNode = { id, n: k, depth, x: 0, parent, cached: false }
    nodes.push(node)
    if (memoized && memo.has(k)) {
      node.cached = true
      node.x = leaf++
      return node.x
    }
    if (k < 2) {
      node.x = leaf++
      memo.add(k)
      return node.x
    }
    const x1 = build(k - 1, depth + 1, id)
    const x2 = build(k - 2, depth + 1, id)
    node.x = (x1 + x2) / 2
    memo.add(k)
    return node.x
  }
  build(n, 0, null)
  return nodes
}
