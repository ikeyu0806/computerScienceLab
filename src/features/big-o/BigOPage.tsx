import { useMemo, useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { useI18n } from '../../i18n'
import { Button, Panel, Slider } from '../../components/ui'
import { buildChartData, CLASSES, formatDuration, formatSci, type ComplexityId } from './complexity'

const OPS_PER_SEC = 1e8
const PRESET_NS = [10, 100, 1_000, 100_000, 1_000_000, 1_000_000_000]

function formatTick(v: number): string {
  if (v >= 1e6 || (v > 0 && v < 1e-2)) return v.toExponential(0).replace('+', '')
  return v.toLocaleString('en-US')
}

export default function BigOPage() {
  const { tr, lang } = useI18n()
  const [maxN, setMaxN] = useState(20)
  const [log, setLog] = useState(false)
  const [enabled, setEnabled] = useState<Record<ComplexityId, boolean>>({
    o1: true,
    ologn: true,
    on: true,
    onlogn: true,
    on2: true,
    o2n: true,
    onfact: false,
  })
  const [n, setN] = useState(1000)

  const data = useMemo(() => buildChartData(maxN), [maxN])
  const toggle = (id: ComplexityId) => setEnabled((e) => ({ ...e, [id]: !e[id] }))

  // 線形軸では指数・階乗が他を押しつぶすので、多項式以下の曲線に合わせて上限を切る
  const last = data[data.length - 1]
  const polyIds: ComplexityId[] = ['o1', 'ologn', 'on', 'onlogn', 'on2']
  const polyMax = Math.max(0, ...polyIds.filter((id) => enabled[id]).map((id) => last[id]))
  const explosive = enabled.o2n || enabled.onfact
  const clipped = !log && explosive && polyMax > 0
  const yDomain: [number, number | string] = log ? [1, 'auto'] : [0, clipped ? Math.ceil(polyMax * 1.15) : 'auto']

  const nSafe = Math.min(1e12, Math.max(1, Math.floor(n) || 1))

  return (
    <div className="space-y-6 pb-12">
      <Panel title={tr({ ja: '増え方をグラフで比べる', en: 'Compare growth rates' })}>
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={tr({ ja: '表示する計算量', en: 'Complexity classes to show' })}>
          {CLASSES.map((c) => (
            <label
              key={c.id}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1 text-sm ${
                enabled[c.id]
                  ? 'border-slate-400 bg-slate-100 dark:border-slate-500 dark:bg-slate-800'
                  : 'border-slate-200 text-slate-500 dark:border-slate-800'
              }`}
            >
              <input type="checkbox" checked={enabled[c.id]} onChange={() => toggle(c.id)} className="accent-indigo-600" />
              <svg width="28" height="8" aria-hidden="true">
                <line x1="0" y1="4" x2="28" y2="4" stroke={c.color} strokeWidth="3" strokeDasharray={c.dash} />
              </svg>
              <span className="font-mono">{c.label}</span>
            </label>
          ))}
        </div>
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Slider
            label={tr({ ja: 'n の範囲', en: 'n range' })}
            value={maxN}
            min={5}
            max={100}
            onChange={setMaxN}
            format={(v) => `≤ ${v}`}
          />
          <span className="inline-flex items-center gap-2 text-sm">
            <span className="text-slate-600 dark:text-slate-400">{tr({ ja: 'Y 軸', en: 'Y axis' })}</span>
            <Button variant={log ? 'secondary' : 'primary'} onClick={() => setLog(false)}>
              {tr({ ja: '線形', en: 'Linear' })}
            </Button>
            <Button variant={log ? 'primary' : 'secondary'} onClick={() => setLog(true)}>
              {tr({ ja: '対数', en: 'Log' })}
            </Button>
          </span>
        </div>
        <div className="h-80 w-full text-slate-600 dark:text-slate-300" role="img" aria-label={tr({ ja: '各計算量の演算回数を n に対して描いた折れ線グラフ', en: 'Line chart of operation counts versus n for each complexity class' })}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.2} />
              <XAxis dataKey="n" type="number" domain={[2, maxN]} tick={{ fill: 'currentColor', fontSize: 12 }} />
              <YAxis
                scale={log ? 'log' : 'linear'}
                domain={yDomain}
                allowDataOverflow
                tickFormatter={formatTick}
                tick={{ fill: 'currentColor', fontSize: 12 }}
                width={52}
              />
              {CLASSES.filter((c) => enabled[c.id]).map((c) => (
                <Line
                  key={c.id}
                  type="monotone"
                  dataKey={c.id}
                  name={c.label}
                  stroke={c.color}
                  strokeWidth={2.5}
                  strokeDasharray={c.dash}
                  dot={false}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          {clipped
            ? tr({
                ja: '線形軸では O(2ⁿ) や O(n!) が突き抜けるため、他の曲線が見える範囲で切っています。「対数」に切り替えると全体を見渡せます。',
                en: 'On a linear axis O(2ⁿ) and O(n!) shoot off the chart, so the view is clipped to the other curves. Switch to "Log" to see everything.',
              })
            : tr({
                ja: '縦軸は演算回数、横軸は入力サイズ n です。対数軸では、直線に近いほど指数的な増え方を表します。',
                en: 'The vertical axis is the number of operations, the horizontal axis is the input size n. On a log axis, a straight line means exponential growth.',
              })}
        </p>
      </Panel>

      <Panel title={tr({ ja: '実際にどれくらい時間がかかる？', en: 'How long would it actually take?' })}>
        <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
          {tr({
            ja: '1 秒に 1 億回（10⁸）の基本操作ができるコンピュータを想定した、おおよその所要時間です（係数や定数項は無視）。',
            en: 'Rough running time on a computer that performs 10⁸ basic operations per second (constant factors ignored).',
          })}
        </p>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 text-sm">
            <span className="text-slate-600 dark:text-slate-400">n =</span>
            <input
              type="number"
              min={1}
              max={1e12}
              value={n}
              onChange={(e) => setN(Number(e.target.value))}
              className="w-40 rounded-md border border-slate-300 bg-white px-2 py-1 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-900"
            />
          </label>
          {PRESET_NS.map((p) => (
            <Button key={p} variant={nSafe === p ? 'primary' : 'secondary'} onClick={() => setN(p)}>
              {p.toLocaleString('en-US')}
            </Button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[28rem] text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-2 pr-3 font-medium">{tr({ ja: '計算量', en: 'Complexity' })}</th>
                <th className="py-2 pr-3 font-medium">{tr({ ja: '操作回数', en: 'Operations' })}</th>
                <th className="py-2 font-medium">{tr({ ja: '所要時間', en: 'Time' })}</th>
              </tr>
            </thead>
            <tbody>
              {CLASSES.map((c) => {
                const l = Math.max(0, c.log10Ops(nSafe))
                const d = formatDuration(l, OPS_PER_SEC, lang)
                return (
                  <tr key={c.id} className="border-t border-slate-200 dark:border-slate-800">
                    <td className="py-2 pr-3 font-mono">{c.label}</td>
                    <td className="py-2 pr-3 tabular-nums">{formatSci(l)}</td>
                    <td className="py-2 tabular-nums">
                      {d.text}
                      {d.beyondUniverse && (
                        <span className="ml-2 rounded bg-rose-100 px-1.5 py-0.5 text-xs text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                          {tr({ ja: '宇宙の年齢（約 138 億年）より長い', en: 'longer than the age of the universe (~13.8 billion years)' })}
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title={tr({ ja: '各クラスの具体例', en: 'Examples of each class' })}>
        <div className="grid gap-3 sm:grid-cols-2">
          {CLASSES.map((c) => (
            <div key={c.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <div className="mb-1 flex items-center gap-2">
                <svg width="24" height="8" aria-hidden="true">
                  <line x1="0" y1="4" x2="24" y2="4" stroke={c.color} strokeWidth="3" strokeDasharray={c.dash} />
                </svg>
                <span className="font-mono font-semibold">{c.label}</span>
              </div>
              <p className="text-sm">{tr(c.examples)}</p>
              <p className="mt-1 text-xs text-slate-500">
                {tr({ ja: '実用の目安: ', en: 'Practical limit: ' })}
                {tr(c.limit)}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">
          {tr({
            ja: 'Big-O は「n が十分大きいときの増え方」だけを表します。定数倍や低次の項は無視するため、n が小さいうちは O(n²) の方が O(n log n) より速いこともあります。',
            en: 'Big-O only describes growth for sufficiently large n. Constant factors and lower-order terms are ignored, so for small n an O(n²) algorithm can beat an O(n log n) one.',
          })}
        </p>
      </Panel>
    </div>
  )
}
