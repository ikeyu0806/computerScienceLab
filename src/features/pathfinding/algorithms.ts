/** グリッド上の経路探索。描画から独立した純粋関数として、全ステップを先に計算して返す。 */

export type AlgoId = 'bfs' | 'dfs' | 'dijkstra' | 'astar' | 'greedy'
export const ALGO_IDS: AlgoId[] = ['bfs', 'dfs', 'dijkstra', 'astar', 'greedy']

/** 「重み」セルに入るときのコスト（通常セルは 1） */
export const WEIGHT_COST = 5

export interface GridSpec {
  rows: number
  cols: number
  /** index = r * cols + c */
  walls: boolean[]
  weights: boolean[]
  start: number
  goal: number
}

export interface SearchStep {
  /** このステップで取り出して確定（訪問）したセル */
  current: number
  /** このステップの後の、まだ訪問していない候補（フロンティア）のセル */
  frontier: number[]
}

export interface SearchResult {
  steps: SearchStep[]
  /** 訪問順 */
  order: number[]
  /** セルごとの訪問順（未訪問は -1） */
  visitIndex: Int32Array
  found: boolean
  /** start から goal までのセル列。見つからなければ空 */
  path: number[]
  /** 経路のコスト（start は含めない）。見つからなければ 0 */
  pathCost: number
  visitedCount: number
}

export function cellCost(spec: GridSpec, idx: number): number {
  return spec.weights[idx] ? WEIGHT_COST : 1
}

export function manhattan(cols: number, a: number, b: number): number {
  return Math.abs(Math.floor(a / cols) - Math.floor(b / cols)) + Math.abs((a % cols) - (b % cols))
}

function neighbors(spec: GridSpec, idx: number): number[] {
  const { rows, cols, walls } = spec
  const r = Math.floor(idx / cols)
  const c = idx % cols
  const out: number[] = []
  if (r > 0 && !walls[idx - cols]) out.push(idx - cols)
  if (c < cols - 1 && !walls[idx + 1]) out.push(idx + 1)
  if (r < rows - 1 && !walls[idx + cols]) out.push(idx + cols)
  if (c > 0 && !walls[idx - 1]) out.push(idx - 1)
  return out
}

interface Entry {
  node: number
  parent: number
  g: number
  key: number
  tie: number
  seq: number
}

/** 小さな二分ヒープ（key, tie, seq の順で比較） */
class MinHeap {
  private a: Entry[] = []
  private less(x: Entry, y: Entry): boolean {
    if (x.key !== y.key) return x.key < y.key
    if (x.tie !== y.tie) return x.tie < y.tie
    return x.seq < y.seq
  }
  get size(): number {
    return this.a.length
  }
  push(e: Entry): void {
    const a = this.a
    a.push(e)
    let i = a.length - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (!this.less(a[i], a[p])) break
      ;[a[i], a[p]] = [a[p], a[i]]
      i = p
    }
  }
  pop(): Entry | undefined {
    const a = this.a
    if (a.length === 0) return undefined
    const top = a[0]
    const last = a.pop() as Entry
    if (a.length > 0) {
      a[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1
        const r = l + 1
        let m = i
        if (l < a.length && this.less(a[l], a[m])) m = l
        if (r < a.length && this.less(a[r], a[m])) m = r
        if (m === i) break
        ;[a[i], a[m]] = [a[m], a[i]]
        i = m
      }
    }
    return top
  }
}

export function runSearch(spec: GridSpec, algo: AlgoId): SearchResult {
  const { rows, cols, start, goal } = spec
  const n = rows * cols
  const closed = new Uint8Array(n)
  const seen = new Uint8Array(n)
  const parent = new Int32Array(n).fill(-1)
  const best = new Float64Array(n).fill(Infinity)
  const open = new Set<number>()
  const steps: SearchStep[] = []
  const order: number[] = []
  const visitIndex = new Int32Array(n).fill(-1)
  const h = (i: number) => manhattan(cols, i, goal)

  // フロンティアのデータ構造: BFS=キュー, DFS=スタック, 他=優先度付きキュー
  const list: Entry[] = []
  let head = 0
  const heap = new MinHeap()
  let seq = 0
  const push = (node: number, par: number, g: number) => {
    let key = 0
    let tie = 0
    if (algo === 'dijkstra') key = g
    else if (algo === 'astar') {
      key = g + h(node)
      tie = h(node)
    } else if (algo === 'greedy') key = h(node)
    const e: Entry = { node, parent: par, g, key, tie, seq: seq++ }
    if (algo === 'bfs' || algo === 'dfs') list.push(e)
    else heap.push(e)
    open.add(node)
  }
  const pop = (): Entry | undefined => {
    if (algo === 'bfs') return head < list.length ? list[head++] : undefined
    if (algo === 'dfs') return list.pop()
    return heap.pop()
  }

  best[start] = 0
  seen[start] = 1
  push(start, -1, 0)

  let found = false
  for (;;) {
    const e = pop()
    if (!e) break
    if (closed[e.node]) continue
    closed[e.node] = 1
    open.delete(e.node)
    parent[e.node] = e.parent
    visitIndex[e.node] = order.length
    order.push(e.node)
    if (e.node === goal) {
      found = true
      steps.push({ current: e.node, frontier: Array.from(open) })
      break
    }
    const nbs = neighbors(spec, e.node)
    // DFS はスタックなので逆順に積み、先頭の近傍から探索する
    if (algo === 'dfs') nbs.reverse()
    for (const nb of nbs) {
      if (closed[nb]) continue
      const ng = e.g + cellCost(spec, nb)
      if (algo === 'bfs' || algo === 'greedy') {
        if (!seen[nb]) {
          seen[nb] = 1
          push(nb, e.node, ng)
        }
      } else if (algo === 'dfs') {
        push(nb, e.node, ng)
      } else if (ng < best[nb]) {
        best[nb] = ng
        push(nb, e.node, ng)
      }
    }
    steps.push({ current: e.node, frontier: Array.from(open) })
  }

  const path: number[] = []
  let pathCost = 0
  if (found) {
    for (let v = goal; v !== -1; v = parent[v]) path.push(v)
    path.reverse()
    for (let i = 1; i < path.length; i++) pathCost += cellCost(spec, path[i])
  }
  return { steps, order, visitIndex, found, path, pathCost, visitedCount: order.length }
}
