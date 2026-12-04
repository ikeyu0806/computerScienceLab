import { useCallback, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useI18n, type Localized } from '../../i18n'
import { Button, Panel, Prose, Select } from '../../components/ui'
import { PlaybackControls, useStepper } from '../../components/playback'
import { ALGO_IDS, WEIGHT_COST, runSearch, type AlgoId, type GridSpec } from './algorithms'
import { COLS, ROWS, emptyGrid, generateMaze, randomWalls } from './grid'

const CELL = 24

const ALGO_NAMES: Record<AlgoId, Localized> = {
  bfs: { ja: '幅優先探索 (BFS)', en: 'Breadth-first search (BFS)' },
  dfs: { ja: '深さ優先探索 (DFS)', en: 'Depth-first search (DFS)' },
  dijkstra: { ja: 'ダイクストラ法', en: "Dijkstra's algorithm" },
  astar: { ja: 'A* 探索', en: 'A* search' },
  greedy: { ja: '貪欲最良優先探索', en: 'Greedy best-first search' },
}

const ALGO_INFO: Record<AlgoId, { structure: Localized; optimal: Localized; complexity: string }> = {
  bfs: {
    structure: { ja: 'キュー (FIFO)', en: 'Queue (FIFO)' },
    optimal: { ja: '歩数が最少（重みは無視）', en: 'Fewest steps (ignores weights)' },
    complexity: 'O(V + E)',
  },
  dfs: {
    structure: { ja: 'スタック (LIFO)', en: 'Stack (LIFO)' },
    optimal: { ja: '保証なし', en: 'Not guaranteed' },
    complexity: 'O(V + E)',
  },
  dijkstra: {
    structure: { ja: '優先度付きキュー（コスト順）', en: 'Priority queue (by cost)' },
    optimal: { ja: 'コスト最小（非負の重み）', en: 'Minimum cost (non-negative weights)' },
    complexity: 'O((V + E) log V)',
  },
  astar: {
    structure: { ja: '優先度付きキュー（コスト + ヒューリスティック）', en: 'Priority queue (cost + heuristic)' },
    optimal: { ja: 'ヒューリスティックが許容的ならコスト最小', en: 'Minimum cost if the heuristic is admissible' },
    complexity: 'O((V + E) log V)',
  },
  greedy: {
    structure: { ja: '優先度付きキュー（ヒューリスティックのみ）', en: 'Priority queue (heuristic only)' },
    optimal: { ja: '保証なし', en: 'Not guaranteed' },
    complexity: 'O((V + E) log V)',
  },
}

type Tool = 'wall' | 'weight'
type Drag = { mode: 'wall' | 'weight' | 'start' | 'goal'; value: boolean; last: number }

/** a から b までのセルを直線で補間（素早いドラッグで抜けないように） */
function lineCells(a: number, b: number): number[] {
  const r0 = Math.floor(a / COLS)
  const c0 = a % COLS
  const r1 = Math.floor(b / COLS)
  const c1 = b % COLS
  const n = Math.max(Math.abs(r1 - r0), Math.abs(c1 - c0))
  const out: number[] = []
  for (let i = 1; i <= n; i++) {
    out.push(Math.round(r0 + ((r1 - r0) * i) / n) * COLS + Math.round(c0 + ((c1 - c0) * i) / n))
  }
  return out
}

function LegendItem({ swatch, label }: { swatch: React.ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        {swatch}
      </svg>
      {label}
    </span>
  )
}

export default function PathfindingPage() {
  const { tr } = useI18n()
  const init = useMemo(() => emptyGrid(), [])
  const [walls, setWalls] = useState<boolean[]>(init.walls)
  const [weights, setWeights] = useState<boolean[]>(init.weights)
  const [start, setStart] = useState(init.start)
  const [goal, setGoal] = useState(init.goal)
  const [algo, setAlgo] = useState<AlgoId>('astar')
  const [tool, setTool] = useState<Tool>('wall')
  const drag = useRef<Drag | null>(null)

  const spec = useMemo<GridSpec>(() => ({ rows: ROWS, cols: COLS, walls, weights, start, goal }), [walls, weights, start, goal])
  const result = useMemo(() => runSearch(spec, algo), [spec, algo])
  const comparison = useMemo(() => ALGO_IDS.map((id) => ({ id, res: runSearch(spec, id) })), [spec])
  const stepper = useStepper(result.steps.length, 6)
  const { index, last } = stepper

  const step = result.steps[Math.min(index, last)]
  const frontier = useMemo(() => new Set(step.frontier), [step])
  const atEnd = index >= last
  const maxVisited = Math.max(1, ...comparison.map((c) => c.res.visitedCount))

  const paint = useCallback(
    (idx: number, d: Drag) => {
      if (d.mode === 'start' || d.mode === 'goal') {
        if (idx === start || idx === goal) return
        setWalls((w) => (w[idx] ? w.map((v, i) => (i === idx ? false : v)) : w))
        if (d.mode === 'start') setStart(idx)
        else setGoal(idx)
        return
      }
      if (idx === start || idx === goal) return
      if (d.mode === 'wall') {
        setWalls((w) => (w[idx] === d.value ? w : w.map((v, i) => (i === idx ? d.value : v))))
        if (d.value) setWeights((w) => (w[idx] ? w.map((v, i) => (i === idx ? false : v)) : w))
      } else {
        setWeights((w) => (w[idx] === d.value ? w : w.map((v, i) => (i === idx ? d.value : v))))
        if (d.value) setWalls((w) => (w[idx] ? w.map((v, i) => (i === idx ? false : v)) : w))
      }
    },
    [start, goal],
  )

  const cellAt = (e: ReactPointerEvent<SVGSVGElement>): number | null => {
    const rect = e.currentTarget.getBoundingClientRect()
    const c = Math.floor(((e.clientX - rect.left) / rect.width) * COLS)
    const r = Math.floor(((e.clientY - rect.top) / rect.height) * ROWS)
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null
    return r * COLS + c
  }

  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    const idx = cellAt(e)
    if (idx === null) return
    e.currentTarget.setPointerCapture(e.pointerId)
    let d: Drag
    if (idx === start) d = { mode: 'start', value: false, last: idx }
    else if (idx === goal) d = { mode: 'goal', value: false, last: idx }
    else if (tool === 'wall') d = { mode: 'wall', value: !walls[idx], last: idx }
    else d = { mode: 'weight', value: !weights[idx], last: idx }
    drag.current = d
    paint(idx, d)
  }
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current
    if (!d) return
    const idx = cellAt(e)
    if (idx === null || idx === d.last) return
    const cells = d.mode === 'start' || d.mode === 'goal' ? [idx] : lineCells(d.last, idx)
    for (const c of cells) paint(c, d)
    d.last = idx
  }
  const onUp = () => {
    drag.current = null
  }

  const clearWalls = () => {
    setWalls(init.walls)
    setWeights(init.weights)
  }
  const makeMaze = () => {
    setWalls(generateMaze(ROWS, COLS))
    setWeights(init.weights)
    setStart(1 * COLS + 1)
    setGoal((ROWS - 2) * COLS + (COLS - 2))
  }
  const makeRandom = () => {
    setWalls(randomWalls(spec, 0.28))
    setWeights(init.weights)
  }
  const resetAll = () => {
    clearWalls()
    setStart(init.start)
    setGoal(init.goal)
  }

  const center = (i: number): [number, number] => [(i % COLS) * CELL + CELL / 2, Math.floor(i / COLS) * CELL + CELL / 2]
  const pathPoints = result.path.map((i) => center(i).join(',')).join(' ')
  const [sx, sy] = center(start)
  const [gx, gy] = center(goal)

  const status = !atEnd
    ? tr({ ja: '探索中…', en: 'Searching…' })
    : result.found
      ? tr({ ja: 'ゴールに到達しました。', en: 'Reached the goal.' })
      : tr({ ja: 'ゴールに到達できません（経路なし）。', en: 'The goal is unreachable (no path).' })

  const cells: React.ReactNode[] = []
  for (let i = 0; i < ROWS * COLS; i++) {
    const x = (i % COLS) * CELL
    const y = Math.floor(i / COLS) * CELL
    const vi = result.visitIndex[i]
    const visited = vi !== -1 && vi <= index
    const isFront = frontier.has(i) && !visited
    let cls = 'fill-white dark:fill-slate-900'
    if (walls[i]) cls = 'fill-slate-700 dark:fill-slate-400'
    else if (visited) cls = 'fill-sky-200 dark:fill-sky-800'
    else if (isFront) cls = 'fill-emerald-200 dark:fill-emerald-800'
    else if (weights[i]) cls = 'fill-amber-100 dark:fill-amber-900/60'
    cells.push(
      <g key={i}>
        <rect
          x={x}
          y={y}
          width={CELL}
          height={CELL}
          className={`${cls} ${isFront ? 'stroke-emerald-600 dark:stroke-emerald-400' : 'stroke-slate-200 dark:stroke-slate-800'}`}
          strokeWidth={isFront ? 2 : 1}
          strokeDasharray={isFront ? '3 2' : undefined}
        />
        {weights[i] && !walls[i] && (
          <text
            x={x + CELL / 2}
            y={y + CELL / 2 + 4}
            textAnchor="middle"
            className="fill-amber-700 text-[11px] font-semibold dark:fill-amber-300"
          >
            {WEIGHT_COST}
          </text>
        )}
      </g>,
    )
  }
  const cur = step.current
  const [cx, cy] = center(cur)

  return (
    <div className="space-y-6">
      <Panel title={tr({ ja: '迷路を描いて探索を再生する', en: 'Draw a maze and replay the search' })}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Select
            label={tr({ ja: 'アルゴリズム', en: 'Algorithm' })}
            value={algo}
            options={ALGO_IDS.map((id) => ({ value: id, label: tr(ALGO_NAMES[id]) }))}
            onChange={setAlgo}
          />
          <Select<Tool>
            label={tr({ ja: 'ペン', en: 'Brush' })}
            value={tool}
            options={[
              { value: 'wall', label: tr({ ja: '壁', en: 'Wall' }) },
              { value: 'weight', label: tr({ ja: `重み（コスト ${WEIGHT_COST}）`, en: `Weight (cost ${WEIGHT_COST})` }) },
            ]}
            onChange={setTool}
          />
          <Button onClick={makeMaze}>{tr({ ja: '迷路を生成', en: 'Random maze' })}</Button>
          <Button onClick={makeRandom}>{tr({ ja: 'ランダムな壁', en: 'Random walls' })}</Button>
          <Button onClick={clearWalls}>{tr({ ja: '壁をクリア', en: 'Clear walls' })}</Button>
          <Button onClick={resetAll}>{tr({ ja: '全て初期化', en: 'Reset all' })}</Button>
        </div>
        <p className="mb-2 text-xs text-slate-500">
          {tr({
            ja: 'セルをクリック／ドラッグで壁（または重み）を描き、もう一度なぞると消せます。S と G はドラッグで動かせます。',
            en: 'Click or drag cells to draw walls (or weights); drag over them again to erase. Drag S and G to move them.',
          })}
        </p>
        <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
          <svg
            viewBox={`0 0 ${COLS * CELL} ${ROWS * CELL}`}
            className="block w-full touch-none select-none"
            role="img"
            aria-label={tr({ ja: '経路探索のグリッド', en: 'Pathfinding grid' })}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            {cells}
            {atEnd && result.found && (
              <polyline
                points={pathPoints}
                fill="none"
                strokeWidth={5}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="stroke-fuchsia-600 dark:stroke-fuchsia-400"
                pointerEvents="none"
              />
            )}
            {!atEnd && <circle cx={cx} cy={cy} r={CELL * 0.22} className="fill-indigo-600 dark:fill-indigo-300" pointerEvents="none" />}
            <g pointerEvents="none">
              <circle cx={sx} cy={sy} r={CELL * 0.42} className="fill-violet-600 stroke-white dark:stroke-slate-900" strokeWidth={1.5} />
              <text x={sx} y={sy + 4.5} textAnchor="middle" className="fill-white text-[12px] font-bold">
                S
              </text>
              <circle cx={gx} cy={gy} r={CELL * 0.42} className="fill-rose-600 stroke-white dark:stroke-slate-900" strokeWidth={1.5} />
              <text x={gx} y={gy + 4.5} textAnchor="middle" className="fill-white text-[12px] font-bold">
                G
              </text>
            </g>
          </svg>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
          <LegendItem swatch={<circle cx="9" cy="9" r="7" className="fill-violet-600" />} label={tr({ ja: 'S: スタート', en: 'S: start' })} />
          <LegendItem swatch={<circle cx="9" cy="9" r="7" className="fill-rose-600" />} label={tr({ ja: 'G: ゴール', en: 'G: goal' })} />
          <LegendItem swatch={<rect x="1" y="1" width="16" height="16" className="fill-slate-700 dark:fill-slate-400" />} label={tr({ ja: '壁', en: 'Wall' })} />
          <LegendItem
            swatch={<rect x="1" y="1" width="16" height="16" className="fill-amber-100 stroke-amber-500 dark:fill-amber-900/60" />}
            label={tr({ ja: `重み（数字 ${WEIGHT_COST} のセル）`, en: `Weight (cell labelled ${WEIGHT_COST})` })}
          />
          <LegendItem
            swatch={<rect x="1" y="1" width="16" height="16" className="fill-sky-200 dark:fill-sky-800" />}
            label={tr({ ja: '訪問済み（塗りつぶし）', en: 'Visited (filled)' })}
          />
          <LegendItem
            swatch={
              <rect x="2" y="2" width="14" height="14" strokeWidth="2" strokeDasharray="3 2" className="fill-emerald-200 stroke-emerald-600 dark:fill-emerald-800" />
            }
            label={tr({ ja: 'フロンティア（破線の枠）', en: 'Frontier (dashed outline)' })}
          />
          <LegendItem
            swatch={<circle cx="9" cy="9" r="4" className="fill-indigo-600 dark:fill-indigo-300" />}
            label={tr({ ja: '今取り出したセル（点）', en: 'Cell just expanded (dot)' })}
          />
          <LegendItem
            swatch={<polyline points="1,14 7,6 11,12 17,3" fill="none" strokeWidth="3" className="stroke-fuchsia-600 dark:stroke-fuchsia-400" />}
            label={tr({ ja: '最終経路（太い線）', en: 'Final path (thick line)' })}
          />
        </div>
        <div className="mt-4">
          <PlaybackControls stepper={stepper} />
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4" aria-live="polite">
          <Stat label={tr({ ja: '訪問したセル', en: 'Nodes visited' })} value={String(Math.min(index + 1, result.visitedCount))} />
          <Stat label={tr({ ja: 'フロンティアの大きさ', en: 'Frontier size' })} value={String(step.frontier.length)} />
          <Stat
            label={tr({ ja: '経路のコスト', en: 'Path cost' })}
            value={atEnd && result.found ? String(result.pathCost) : '—'}
          />
          <Stat
            label={tr({ ja: '経路の長さ（歩数）', en: 'Path length (steps)' })}
            value={atEnd && result.found ? String(result.path.length - 1) : '—'}
          />
        </dl>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{status}</p>
      </Panel>

      <Panel title={tr({ ja: '同じグリッドでアルゴリズムを比較', en: 'Compare all algorithms on this grid' })}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-700">
                <th className="py-2 pr-3 font-medium">{tr({ ja: 'アルゴリズム', en: 'Algorithm' })}</th>
                <th className="py-2 pr-3 font-medium">{tr({ ja: '訪問したセル数', en: 'Nodes visited' })}</th>
                <th className="py-2 pr-3 font-medium">{tr({ ja: '経路コスト', en: 'Path cost' })}</th>
                <th className="py-2 font-medium">{tr({ ja: '歩数', en: 'Steps' })}</th>
              </tr>
            </thead>
            <tbody>
              {comparison.map(({ id, res }) => (
                <tr
                  key={id}
                  className={`border-b border-slate-100 dark:border-slate-800 ${id === algo ? 'bg-indigo-50 font-medium dark:bg-indigo-950/40' : ''}`}
                >
                  <td className="py-2 pr-3">
                    {tr(ALGO_NAMES[id])}
                    {id === algo && <span className="ml-1 text-xs text-indigo-600 dark:text-indigo-400">{tr({ ja: '（再生中）', en: '(playing)' })}</span>}
                  </td>
                  <td className="py-2 pr-3">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-28 rounded bg-slate-100 dark:bg-slate-800" aria-hidden="true">
                        <div className="h-2 rounded bg-sky-500" style={{ width: `${(res.visitedCount / maxVisited) * 100}%` }} />
                      </div>
                      <span className="tabular-nums">{res.visitedCount}</span>
                    </div>
                  </td>
                  <td className="py-2 pr-3 tabular-nums">{res.found ? res.pathCost : tr({ ja: '経路なし', en: 'no path' })}</td>
                  <td className="py-2 tabular-nums">{res.found ? res.path.length - 1 : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {tr({
            ja: '壁や重みを変えると表も更新されます。重みを置くと、BFS（歩数最少）とダイクストラ／A*（コスト最小）の経路コストが食い違います。',
            en: 'The table updates as you edit the grid. Add weights and BFS (fewest steps) will diverge from Dijkstra/A* (lowest cost).',
          })}
        </p>
      </Panel>

      <Panel title={tr({ ja: '解説', en: 'Explanation' })}>
        <div className="mb-4 overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-700">
                <th className="py-2 pr-3 font-medium">{tr({ ja: 'アルゴリズム', en: 'Algorithm' })}</th>
                <th className="py-2 pr-3 font-medium">{tr({ ja: 'データ構造', en: 'Data structure' })}</th>
                <th className="py-2 pr-3 font-medium">{tr({ ja: '最短性', en: 'Optimality' })}</th>
                <th className="py-2 font-medium">{tr({ ja: '計算量', en: 'Complexity' })}</th>
              </tr>
            </thead>
            <tbody>
              {ALGO_IDS.map((id) => (
                <tr key={id} className="border-b border-slate-100 align-top dark:border-slate-800">
                  <td className="py-2 pr-3 font-medium">{tr(ALGO_NAMES[id])}</td>
                  <td className="py-2 pr-3">{tr(ALGO_INFO[id].structure)}</td>
                  <td className="py-2 pr-3">{tr(ALGO_INFO[id].optimal)}</td>
                  <td className="py-2 font-mono text-xs">{ALGO_INFO[id].complexity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Prose>
          {tr({
            ja: (
              <>
                <p>
                  グリッドは「セル＝頂点、隣り合うセル＝辺」のグラフです。どのアルゴリズムも、<strong>フロンティア</strong>
                  （発見済みだが未訪問の頂点）から1つ取り出して訪問し、その隣を新たにフロンティアへ加える、という同じ骨格で動きます。違いは「次にどれを取り出すか」だけで、それを決めるのがデータ構造です。
                </p>
                <ul>
                  <li>
                    <strong>BFS</strong>：キュー（先入れ先出し）。開始点から近い順に広がるので、重みのないグラフでは歩数が最少の経路が見つかります。
                  </li>
                  <li>
                    <strong>DFS</strong>：スタック（後入れ先出し）。行き止まりまで突き進むため、ゴールには着きやすい一方、遠回りの経路を返すことがあり最短性は保証されません。
                  </li>
                  <li>
                    <strong>ダイクストラ法</strong>：優先度付きキューで、開始点からの累積コストが最小の頂点を取り出します。辺のコストが非負なら最小コストの経路を保証します。重みのないグラフでは BFS と同じ結果になります。
                  </li>
                  <li>
                    <strong>A*</strong>：累積コスト g にゴールまでの推定コスト h（ここではマンハッタン距離）を足した f = g + h の最小を取り出します。ゴールの方向へ探索が偏るので、訪問するセルが減ります。
                  </li>
                  <li>
                    <strong>貪欲最良優先探索</strong>：h だけで選びます。速いことが多いものの、壁に囲まれた袋小路に入り込むと最短にならないことがあります。
                  </li>
                </ul>
                <h3>ヒューリスティックと許容性</h3>
                <p>
                  ヒューリスティックとは「ゴールまでの残りコストの見積もり」です。見積もりが<strong>本当の残りコストを決して超えない</strong>とき、それは
                  <strong>許容的 (admissible)</strong> であり、A* は最小コストの経路を返します。このグリッドでは、斜め移動がなく1歩のコストが最小でも 1
                  なので、マンハッタン距離は許容的です。h = 0 にすると A* はダイクストラ法に一致します。
                </p>
                <h3>計算量</h3>
                <p>
                  V は頂点数、E は辺数です。BFS と DFS は各頂点・各辺を高々1回見るので O(V + E)。優先度付きキューを使う方法は、取り出しと更新に
                  O(log V) かかるため O((V + E) log V) です。A* も最悪計算量は同じですが、よいヒューリスティックがあれば実際に訪問する頂点はずっと少なくなります。
                </p>
              </>
            ),
            en: (
              <>
                <p>
                  A grid is a graph: each cell is a vertex and neighbouring cells are joined by edges. Every algorithm here shares one skeleton: take a vertex
                  from the <strong>frontier</strong> (discovered but not yet visited), visit it, and add its neighbours to the frontier. They differ only in
                  which vertex is taken next, and that is decided by the data structure.
                </p>
                <ul>
                  <li>
                    <strong>BFS</strong>: a queue (first in, first out). It spreads outward in rings, so on an unweighted graph it finds a path with the fewest
                    steps.
                  </li>
                  <li>
                    <strong>DFS</strong>: a stack (last in, first out). It dives down one corridor until it is stuck. It tends to reach the goal, but the path
                    can be long and is not guaranteed to be shortest.
                  </li>
                  <li>
                    <strong>Dijkstra</strong>: a priority queue that pops the vertex with the lowest accumulated cost from the start. With non-negative edge
                    costs it guarantees the cheapest path, and on an unweighted graph it behaves like BFS.
                  </li>
                  <li>
                    <strong>A*</strong>: pops the minimum of f = g + h, the cost so far plus an estimate h of the cost to the goal (here, Manhattan distance).
                    The search leans toward the goal, so it visits fewer cells.
                  </li>
                  <li>
                    <strong>Greedy best-first</strong>: orders by h alone. It is often fast, but it can walk into a dead end behind a wall and return a path
                    that is not the shortest.
                  </li>
                </ul>
                <h3>Heuristics and admissibility</h3>
                <p>
                  A heuristic is an estimate of the remaining cost to the goal. If it <strong>never overestimates</strong> the true remaining cost it is{' '}
                  <strong>admissible</strong>, and A* returns a minimum-cost path. On this grid there are no diagonal moves and every step costs at least 1, so
                  Manhattan distance is admissible. Setting h = 0 turns A* into Dijkstra.
                </p>
                <h3>Complexity</h3>
                <p>
                  Let V be the number of vertices and E the number of edges. BFS and DFS look at each vertex and edge at most once: O(V + E). The
                  priority-queue methods pay O(log V) per push or pop, giving O((V + E) log V). A* has the same worst case, but with a good heuristic it
                  visits far fewer vertices in practice.
                </p>
              </>
            ),
          })}
        </Prose>
      </Panel>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  )
}
