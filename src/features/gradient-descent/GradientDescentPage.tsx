import { useMemo, useState, type ReactNode } from 'react'
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useI18n } from '../../i18n'
import { Panel, Prose, Select, Slider } from '../../components/ui'
import { PlaybackControls, useStepper } from '../../components/playback'
import LossSurface from './LossSurface'
import MiniMap from './MiniMap'
import { OBJECTIVES, OBJECTIVE_IDS, type ObjectiveId, type Point2 } from './objectives'
import { OPTIMIZER_IDS, runOptimizer, type OptimizerId } from './optimizers'
import { OPTIMIZER_COLORS, OPTIMIZER_DASH, OPTIMIZER_LABELS } from './palette'

const STEPS = 300
const LOSS_CAP = 1e6
const FLOOR = 1e-6

export default function GradientDescentPage() {
  const { tr } = useI18n()
  const [fnId, setFnId] = useState<ObjectiveId>('bowl')
  const obj = OBJECTIVES[fnId]
  const [lrExp, setLrExp] = useState(Math.log10(obj.defaultLr))
  const [start, setStart] = useState<Point2>(obj.defaultStart)
  const [enabled, setEnabled] = useState<Set<OptimizerId>>(new Set(['sgd', 'momentum', 'rmsprop', 'adam']))
  const lr = Math.pow(10, lrExp)

  const stepper = useStepper(STEPS + 1, 6)
  const index = stepper.index

  const paths = useMemo(
    () =>
      OPTIMIZER_IDS.filter((id) => enabled.has(id)).map((id) => ({
        id,
        path: runOptimizer(id, obj, start, lr, STEPS),
      })),
    [enabled, obj, start, lr],
  )

  const chartData = useMemo(() => {
    const rows: Record<string, number>[] = []
    for (let i = 0; i <= STEPS; i++) {
      const row: Record<string, number> = { i }
      for (const { id, path } of paths) {
        row[id] = Math.min(LOSS_CAP, Math.max(FLOOR, path[i].loss - obj.minValue))
      }
      rows.push(row)
    }
    return rows
  }, [paths, obj])

  const changeFn = (id: ObjectiveId) => {
    const o = OBJECTIVES[id]
    setFnId(id)
    setLrExp(Math.log10(o.defaultLr))
    setStart(o.defaultStart)
  }
  const toggle = (id: OptimizerId) => {
    setEnabled((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  const clampStart = (p: Point2): Point2 => ({
    x: Math.max(obj.domain.xMin, Math.min(obj.domain.xMax, p.x)),
    y: Math.max(obj.domain.yMin, Math.min(obj.domain.yMax, p.y)),
  })

  const fnLabels: Record<ObjectiveId, string> = {
    bowl: tr({ ja: '凸な碗（楕円）', en: 'Convex bowl (elliptic)' }),
    rosenbrock: tr({ ja: 'Rosenbrock（細い谷）', en: 'Rosenbrock (narrow ravine)' }),
    saddle: tr({ ja: '鞍点', en: 'Saddle point' }),
    himmelblau: tr({ ja: 'Himmelblau（極小が4つ）', en: 'Himmelblau (4 minima)' }),
  }

  return (
    <div className="space-y-6">
      <Panel title={tr({ ja: '設定', en: 'Settings' })}>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Select
            label={tr({ ja: '関数', en: 'Function' })}
            value={fnId}
            options={OBJECTIVE_IDS.map((id) => ({ value: id, label: fnLabels[id] }))}
            onChange={changeFn}
          />
          <Slider
            label={tr({ ja: '学習率 η', en: 'Learning rate η' })}
            value={lrExp}
            min={-4}
            max={0.5}
            step={0.05}
            onChange={setLrExp}
            format={(v) => Math.pow(10, v).toPrecision(2)}
          />
          <Slider
            label="x₀"
            value={start.x}
            min={obj.domain.xMin}
            max={obj.domain.xMax}
            step={0.05}
            onChange={(x) => setStart({ ...start, x })}
            format={(v) => v.toFixed(2)}
          />
          <Slider
            label="y₀"
            value={start.y}
            min={obj.domain.yMin}
            max={obj.domain.yMax}
            step={0.05}
            onChange={(y) => setStart({ ...start, y })}
            format={(v) => v.toFixed(2)}
          />
        </div>
        <fieldset className="mt-4">
          <legend className="mb-1 text-sm text-slate-600 dark:text-slate-400">
            {tr({ ja: '表示する最適化手法', en: 'Optimizers to show' })}
          </legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {OPTIMIZER_IDS.map((id) => (
              <label key={id} className="inline-flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={enabled.has(id)}
                  onChange={() => toggle(id)}
                  className="accent-indigo-600"
                />
                <span
                  className="inline-block h-1 w-6 rounded"
                  style={{ backgroundColor: OPTIMIZER_COLORS[id] }}
                  aria-hidden="true"
                />
                {OPTIMIZER_LABELS[id]}
              </label>
            ))}
          </div>
        </fieldset>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-[1fr_16rem]">
        <Panel title={tr({ ja: '損失曲面（ドラッグで回転・ホイールで拡大）', en: 'Loss surface (drag to rotate, wheel to zoom)' })}>
          <div className="h-[420px] w-full overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
            <LossSurface obj={obj} paths={paths} index={index} />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {tr({
              ja: '黄色のリングが極小点。細い線は最後までの軌跡、太い線と球が現在のステップまでの軌跡です。',
              en: 'Yellow rings mark minima. Thin lines show the full path; thick lines and balls show progress up to the current step.',
            })}
          </p>
        </Panel>
        <Panel title={tr({ ja: '開始点（クリックで選択）', en: 'Start point (click)' })}>
          <MiniMap
            obj={obj}
            paths={paths}
            index={index}
            start={start}
            onPick={(p) => setStart(clampStart(p))}
            label={tr({ ja: '真上から見た等高線図', en: 'Top-down contour map' })}
          />
          <p className="mt-2 text-xs text-slate-500">
            {tr({ ja: '白い十字が開始点。濃い帯が等高線です。', en: 'The white cross is the start. Dark bands are contour lines.' })}
          </p>
          <ul className="mt-3 space-y-1 text-sm" aria-label={tr({ ja: '凡例と現在の値', en: 'Legend and current values' })}>
            {paths.map(({ id, path }) => {
              const p = path[Math.min(index, path.length - 1)]
              return (
                <li key={id} className="flex items-center gap-2">
                  <span className="inline-block h-3 w-3 rounded-full" style={{ backgroundColor: OPTIMIZER_COLORS[id] }} aria-hidden="true" />
                  <span className="font-medium">{OPTIMIZER_LABELS[id]}</span>
                  <span className="ml-auto tabular-nums text-slate-500">f = {formatLoss(p.loss)}</span>
                </li>
              )
            })}
          </ul>
        </Panel>
      </div>

      <Panel>
        <PlaybackControls stepper={stepper} />
        <p className="mt-2 text-xs text-slate-500">
          {tr({ ja: 'ステップ = 更新の回数（イテレーション）。', en: 'Step = iteration (number of updates).' })}
        </p>
      </Panel>

      <Panel title={tr({ ja: '損失（最小値からの差）の推移', en: 'Loss above the minimum vs. iteration' })}>
        <div className="h-72 w-full">
          <ResponsiveContainer>
            <LineChart data={chartData} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.35} />
              <XAxis dataKey="i" stroke="#94a3b8" tick={{ fontSize: 12 }} />
              <YAxis
                scale="log"
                domain={[1e-4, 'auto']}
                allowDataOverflow
                stroke="#94a3b8"
                tick={{ fontSize: 12 }}
                width={56}
                tickFormatter={(v: number) => v.toExponential(0)}
              />
              <Tooltip
                formatter={(v) => (typeof v === 'number' ? formatLoss(v) : String(v))}
                labelFormatter={(l) => `${tr({ ja: 'ステップ', en: 'Step' })} ${String(l)}`}
                contentStyle={{ backgroundColor: 'rgba(15,23,42,0.92)', border: 'none', borderRadius: 8, color: '#f1f5f9' }}
              />
              <Legend />
              {paths.map(({ id }) => (
                <Line
                  key={id}
                  type="monotone"
                  dataKey={id}
                  name={OPTIMIZER_LABELS[id]}
                  stroke={OPTIMIZER_COLORS[id]}
                  strokeDasharray={OPTIMIZER_DASH[id]}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              ))}
              <ReferenceLine x={index} stroke="#6366f1" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {tr({
            ja: '縦軸は対数。f − f_min が 10⁻⁴ を下回ると下端に張り付きます。紫の縦線が現在のステップです。',
            en: 'Log scale on the y axis; values below 10⁻⁴ stick to the bottom. The purple vertical line is the current step.',
          })}
        </p>
      </Panel>

      <Panel title={tr({ ja: '解説', en: 'Explanation' })}>
        <Prose>{tr<ReactNode>({ ja: <ExplainJa />, en: <ExplainEn /> })}</Prose>
      </Panel>
    </div>
  )
}

function formatLoss(v: number): string {
  if (!Number.isFinite(v)) return '∞'
  const a = Math.abs(v)
  if (a !== 0 && (a < 1e-3 || a >= 1e5)) return v.toExponential(2)
  return v.toFixed(3)
}

const preClass = 'overflow-x-auto'

function ExplainJa() {
  return (
    <>
      <h3>勾配とは</h3>
      <p>
        損失関数 f(x, y) の勾配 ∇f = (∂f/∂x, ∂f/∂y) は、「いまの場所から見て最も急に登る向き」を指すベクトルです。
        登る向きの逆に少しずつ進めば損失は減っていきます。これが勾配降下法で、一歩の大きさを決めるのが学習率 η です。
      </p>
      <pre className={preClass}>{`θ ← θ − η ∇f(θ)            （SGD：素朴な勾配降下）`}</pre>
      <h3>各最適化手法の更新式</h3>
      <pre className={preClass}>{`Momentum:  v ← βv − η ∇f(θ)            θ ← θ + v
Nesterov:  v ← βv − η ∇f(θ + βv)       θ ← θ + v
RMSProp:   s ← ρs + (1−ρ) g²          θ ← θ − η g / (√s + ε)
Adam:      m ← β₁m + (1−β₁) g         v ← β₂v + (1−β₂) g²
           m̂ = m/(1−β₁ᵗ)  v̂ = v/(1−β₂ᵗ)
           θ ← θ − η m̂ / (√v̂ + ε)      （g = ∇f(θ)、積・平方は成分ごと）`}</pre>
      <p>
        ここでは β = 0.9、ρ = 0.9、β₁ = 0.9、β₂ = 0.999、ε = 10⁻⁸ に固定しています。
        Adam は勾配の大きさで割るため、1 歩の大きさがおおむね η 以内に収まります。
      </p>
      <h3>学習率の影響</h3>
      <ul>
        <li>小さすぎる：安定しますが、谷底に着くまでに非常に多くのステップが必要です。</li>
        <li>大きすぎる：谷の両側を行き来して振動したり、損失が逆に増えて発散したりします（碗で η を 0.5 より大きくしてみてください）。</li>
        <li>曲率が方向によって違う関数（楕円の碗・Rosenbrock）では、急な方向に合わせて η を決めるので、緩やかな方向の進みが遅くなります。</li>
      </ul>
      <h3>なぜ Momentum が細い谷で効くのか</h3>
      <p>
        細い谷では、勾配は主に谷の壁に向かう成分が大きく、谷底に沿った成分は小さくなります。素朴な SGD は壁の間でジグザグしながらゆっくり進みます。
        Momentum は過去の勾配を積み上げるので、壁方向の符号が入れ替わる成分は打ち消し合い、谷に沿った一定方向の成分は加速します。
        RMSProp と Adam は座標ごとに勾配の大きさで割ることで、急な方向と緩い方向のスケール差をならします。
      </p>
      <h3>局所解と鞍点</h3>
      <p>
        Himmelblau には極小が 4 つあり、どの谷に落ちるかは開始点と最適化手法で変わります。鞍点では勾配がほぼ 0 になるため、
        ぴったり近くから始めると SGD は長く停滞します。Momentum や Adam は慣性や勾配の正規化のおかげで抜け出しやすい傾向があります。
        一方で、どれも「より良い谷」を保証するものではありません。
      </p>
    </>
  )
}

function ExplainEn() {
  return (
    <>
      <h3>What is a gradient?</h3>
      <p>
        The gradient ∇f = (∂f/∂x, ∂f/∂y) of a loss function f(x, y) is the vector pointing in the direction of steepest ascent from where you stand.
        Moving a little in the opposite direction lowers the loss. That is gradient descent, and the learning rate η sets the step size.
      </p>
      <pre className={preClass}>{`θ ← θ − η ∇f(θ)            (SGD: plain gradient descent)`}</pre>
      <h3>Update rules</h3>
      <pre className={preClass}>{`Momentum:  v ← βv − η ∇f(θ)            θ ← θ + v
Nesterov:  v ← βv − η ∇f(θ + βv)       θ ← θ + v
RMSProp:   s ← ρs + (1−ρ) g²          θ ← θ − η g / (√s + ε)
Adam:      m ← β₁m + (1−β₁) g         v ← β₂v + (1−β₂) g²
           m̂ = m/(1−β₁ᵗ)  v̂ = v/(1−β₂ᵗ)
           θ ← θ − η m̂ / (√v̂ + ε)      (g = ∇f(θ); products and squares are per component)`}</pre>
      <p>
        Fixed here: β = 0.9, ρ = 0.9, β₁ = 0.9, β₂ = 0.999, ε = 10⁻⁸. Because Adam divides by the gradient scale, each step stays roughly within η.
      </p>
      <h3>Effect of the learning rate</h3>
      <ul>
        <li>Too small: stable, but it takes a very large number of steps to reach the bottom.</li>
        <li>Too large: the path oscillates across the valley or the loss grows and diverges (raise η above 0.5 on the bowl).</li>
        <li>When curvature differs by direction (elliptic bowl, Rosenbrock), η is limited by the steepest direction, so progress along the gentle direction is slow.</li>
      </ul>
      <h3>Why momentum helps in ravines</h3>
      <p>
        In a narrow ravine the gradient mostly points at the walls, with only a small component along the floor. Plain SGD zig-zags between the walls and crawls forward.
        Momentum accumulates past gradients: components that flip sign across the walls cancel, while the consistent component along the floor builds up speed.
        RMSProp and Adam divide each coordinate by its gradient scale, which evens out steep and gentle directions.
      </p>
      <h3>Local minima and saddle points</h3>
      <p>
        Himmelblau has four minima; which one you reach depends on the start point and the optimizer. Near a saddle point the gradient is almost zero,
        so SGD can stall for a long time if it starts close to it. Momentum and Adam tend to escape thanks to inertia and gradient normalization.
        None of them guarantees finding the best valley, though.
      </p>
    </>
  )
}
