import { useMemo, useState } from 'react'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useI18n } from '../../i18n'
import { Panel, Slider } from '../../components/ui'
import { fibCallsMemo, fibCallsNaive, fibTree, type FibNode } from './dp'

const W = 46
const H = 52

function Tree({ nodes, label }: { nodes: FibNode[]; label: string }) {
  const maxX = Math.max(...nodes.map((n) => n.x))
  const maxD = Math.max(...nodes.map((n) => n.depth))
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const px = (x: number) => 24 + x * W
  const py = (d: number) => 22 + d * H
  const seenSub = new Map<number, number>()
  for (const n of nodes) seenSub.set(n.n, (seenSub.get(n.n) ?? 0) + 1)
  return (
    <div className="overflow-x-auto">
      <svg width={px(maxX) + 24} height={py(maxD) + 22} role="img" aria-label={label} className="min-w-full">
        {nodes.map((n) => {
          if (n.parent === null) return null
          const p = byId.get(n.parent)
          if (!p) return null
          return <line key={`e${n.id}`} x1={px(p.x)} y1={py(p.depth)} x2={px(n.x)} y2={py(n.depth)} className="stroke-slate-300 dark:stroke-slate-600" />
        })}
        {nodes.map((n) => {
          const dup = (seenSub.get(n.n) ?? 0) > 1
          return (
            <g key={n.id}>
              <circle
                cx={px(n.x)}
                cy={py(n.depth)}
                r={15}
                strokeWidth={2}
                strokeDasharray={n.cached ? '3 2' : undefined}
                className={
                  n.cached
                    ? 'fill-emerald-100 stroke-emerald-600 dark:fill-emerald-900/50 dark:stroke-emerald-400'
                    : dup
                      ? 'fill-amber-100 stroke-amber-600 dark:fill-amber-900/50 dark:stroke-amber-400'
                      : 'fill-white stroke-slate-400 dark:fill-slate-900 dark:stroke-slate-500'
                }
              />
              <text x={px(n.x)} y={py(n.depth) + 4} textAnchor="middle" className="fill-slate-800 text-[11px] font-medium dark:fill-slate-100">
                {n.n}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function FibonacciLab() {
  const { tr } = useI18n()
  const [n, setN] = useState(6)
  const naive = useMemo(() => fibTree(n, false), [n])
  const memo = useMemo(() => fibTree(n, true), [n])
  const data = useMemo(
    () => Array.from({ length: 30 }, (_, k) => ({ n: k + 1, naive: fibCallsNaive(k + 1), memo: fibCallsMemo(k + 1) })),
    [],
  )
  const fmt = (x: number) => x.toLocaleString()

  return (
    <div className="space-y-6">
      <Panel title={tr({ ja: 'fib(n) の再帰呼び出しの木', en: 'Recursion tree of fib(n)' })}>
        <div className="mb-3">
          <Slider label="n" value={n} min={2} max={8} onChange={setN} />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <h3 className="mb-1 text-sm font-semibold">
              {tr({ ja: '素朴な再帰', en: 'Naive recursion' })}: {fmt(naive.length)} {tr({ ja: '回の呼び出し', en: 'calls' })}
            </h3>
            <Tree nodes={naive} label={tr({ ja: '素朴な再帰の呼び出しの木', en: 'Naive recursion call tree' })} />
          </div>
          <div>
            <h3 className="mb-1 text-sm font-semibold">
              {tr({ ja: 'メモ化再帰', en: 'Memoised recursion' })}: {fmt(memo.length)} {tr({ ja: '回の呼び出し', en: 'calls' })}
            </h3>
            <Tree nodes={memo} label={tr({ ja: 'メモ化再帰の呼び出しの木', en: 'Memoised call tree' })} />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-4 w-4 rounded-full border-2 border-amber-600 bg-amber-100 dark:bg-amber-900/50" aria-hidden="true" />
            {tr({ ja: '同じ引数が何度も現れる呼び出し（塗り・実線）', en: 'Same argument computed repeatedly (solid)' })}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-4 w-4 rounded-full border-2 border-dashed border-emerald-600 bg-emerald-100 dark:bg-emerald-900/50" aria-hidden="true" />
            {tr({ ja: 'メモから即答した呼び出し（破線の枠）', en: 'Answered from the memo (dashed outline)' })}
          </span>
        </div>
      </Panel>

      <Panel title={tr({ ja: '呼び出し回数の増え方', en: 'How the call count grows' })}>
        <div className="h-72 w-full" role="img" aria-label={tr({ ja: '呼び出し回数の片対数グラフ', en: 'Log-scale chart of call counts' })}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.4} />
              <XAxis dataKey="n" stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 12 }} />
              <YAxis scale="log" domain={[1, 'auto']} allowDataOverflow stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 12 }} width={64} tickFormatter={(v: number) => v.toLocaleString()} />
              <Tooltip formatter={(v) => (typeof v === 'number' ? v.toLocaleString() : String(v))} labelFormatter={(l) => `n = ${l}`} />
              <Legend />
              <Line type="monotone" dataKey="naive" name={tr({ ja: '素朴な再帰 O(2ⁿ)', en: 'Naive O(2ⁿ)' })} stroke="#e11d48" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="memo" name={tr({ ja: 'メモ化 O(n)', en: 'Memoised O(n)' })} stroke="#059669" strokeWidth={2} strokeDasharray="6 3" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          {tr({
            ja: `縦軸は対数目盛です。n = 30 で素朴な再帰は ${fmt(fibCallsNaive(30))} 回、メモ化は ${fmt(fibCallsMemo(30))} 回です。`,
            en: `The vertical axis is logarithmic. At n = 30, naive recursion makes ${fmt(fibCallsNaive(30))} calls; memoisation makes ${fmt(fibCallsMemo(30))}.`,
          })}
        </p>
      </Panel>
    </div>
  )
}
