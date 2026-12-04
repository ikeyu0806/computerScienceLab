import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useI18n } from '../../i18n'
import { Button, Panel, Prose, Select, Slider } from '../../components/ui'
import { DATASET_KINDS, makeDataset, type DatasetKind } from './datasets'
import Heatmap from './Heatmap'
import NetworkDiagram from './NetworkDiagram'
import {
  cloneNetwork,
  createNetwork,
  evaluate,
  mulberry32,
  trainEpoch,
  type Activation,
  type Network,
  type OptimizerKind,
} from './mlp'

interface Snapshot {
  epoch: number
  net: Network
  loss: number
  accuracy: number
  history: { epoch: number; loss: number }[]
}

const MAX_HISTORY = 20000
const CHART_POINTS = 300
const DATA_SEED = 7

export default function NeuralNetworkPage() {
  const { tr } = useI18n()
  const [kind, setKind] = useState<DatasetKind>('xor')
  const [noise, setNoise] = useState(0.1)
  const [hiddenLayers, setHiddenLayers] = useState(1)
  const [neurons, setNeurons] = useState(4)
  const [activation, setActivation] = useState<Activation>('tanh')
  const [optimizer, setOptimizer] = useState<OptimizerKind>('adam')
  const [lrExp, setLrExp] = useState(-1.5)
  const [perFrame, setPerFrame] = useState(3)
  const [playing, setPlaying] = useState(false)
  const [seed, setSeed] = useState(1)
  const [snap, setSnap] = useState<Snapshot | null>(null)

  const data = useMemo(() => makeDataset(kind, 160, noise, DATA_SEED), [kind, noise])

  const netRef = useRef<Network | null>(null)
  const historyRef = useRef<{ epoch: number; loss: number }[]>([])
  const epochRef = useRef(0)
  const dataRef = useRef(data)
  const settingsRef = useRef({ lr: Math.pow(10, lrExp), optimizer, perFrame })
  useEffect(() => {
    dataRef.current = data
    settingsRef.current = { lr: Math.pow(10, lrExp), optimizer, perFrame }
  }, [data, lrExp, optimizer, perFrame])

  const publish = useCallback(() => {
    const net = netRef.current
    if (!net) return
    const d = dataRef.current
    const { loss, accuracy } = evaluate(net, d.xs, d.ys)
    setSnap({ epoch: epochRef.current, net: cloneNetwork(net), loss, accuracy, history: [...historyRef.current] })
  }, [])

  /** n エポック進める */
  const runEpochs = useCallback(
    (n: number) => {
      const net = netRef.current
      if (!net) return
      const d = dataRef.current
      const { lr, optimizer: opt } = settingsRef.current
      for (let i = 0; i < n; i++) {
        const loss = trainEpoch(net, d.xs, d.ys, { lr, optimizer: opt })
        epochRef.current += 1
        historyRef.current.push({ epoch: epochRef.current, loss })
      }
      if (historyRef.current.length > MAX_HISTORY) {
        historyRef.current = historyRef.current.filter((_, i) => i % 2 === 0)
      }
      publish()
    },
    [publish],
  )

  // 構成・データ・シードが変わったらネットワークを作り直す
  useEffect(() => {
    const sizes = [2, ...Array.from({ length: hiddenLayers }, () => neurons), 1]
    netRef.current = createNetwork(sizes, activation, mulberry32(seed * 1000 + 17))
    historyRef.current = []
    epochRef.current = 0
    setPlaying(false)
    publish()
  }, [hiddenLayers, neurons, activation, seed, data, publish])

  // 学習ループ。1 フレームに数エポック進める
  useEffect(() => {
    if (!playing) return
    let raf = 0
    const tick = () => {
      runEpochs(settingsRef.current.perFrame)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, runEpochs])

  const chartData = useMemo(() => {
    if (!snap) return []
    const stride = Math.max(1, Math.ceil(snap.history.length / CHART_POINTS))
    return snap.history.filter((_, i) => i % stride === 0)
  }, [snap])

  const kindLabels: Record<DatasetKind, string> = {
    circle: tr({ ja: '円（内側 / 外側）', en: 'Circle (inside / outside)' }),
    xor: tr({ ja: 'XOR（4 象限）', en: 'XOR (quadrants)' }),
    spiral: tr({ ja: '2 つの渦巻き', en: 'Two spirals' }),
    linear: tr({ ja: '直線で分けられる', en: 'Linear split' }),
  }
  const actLabels: Record<Activation, string> = {
    tanh: 'tanh',
    relu: 'ReLU',
    sigmoid: tr({ ja: 'シグモイド', en: 'Sigmoid' }),
    linear: tr({ ja: '線形（恒等）', en: 'Linear (identity)' }),
  }

  return (
    <div className="space-y-6">
      <Panel title={tr({ ja: 'データとネットワーク', en: 'Data and network' })}>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Select
            label={tr({ ja: 'データ', en: 'Dataset' })}
            value={kind}
            options={DATASET_KINDS.map((k) => ({ value: k, label: kindLabels[k] }))}
            onChange={setKind}
          />
          <Slider
            label={tr({ ja: 'ノイズ', en: 'Noise' })}
            value={noise}
            min={0}
            max={0.5}
            step={0.01}
            onChange={setNoise}
            format={(v) => v.toFixed(2)}
          />
          <Slider
            label={tr({ ja: '隠れ層の数', en: 'Hidden layers' })}
            value={hiddenLayers}
            min={0}
            max={3}
            onChange={setHiddenLayers}
          />
          <Slider
            label={tr({ ja: '層あたりのニューロン数', en: 'Neurons per layer' })}
            value={neurons}
            min={1}
            max={8}
            onChange={setNeurons}
          />
          <Select
            label={tr({ ja: '活性化関数', en: 'Activation' })}
            value={activation}
            options={(['tanh', 'relu', 'sigmoid', 'linear'] as Activation[]).map((a) => ({ value: a, label: actLabels[a] }))}
            onChange={setActivation}
          />
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {tr({
            ja: '隠れ層を 0 にすると入力から出力へ直接つなぐ（ロジスティック回帰と同じ）構成になります。',
            en: 'With 0 hidden layers the inputs connect directly to the output (equivalent to logistic regression).',
          })}
        </p>
      </Panel>

      <Panel title={tr({ ja: '学習', en: 'Training' })}>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Select
            label={tr({ ja: '最適化', en: 'Optimizer' })}
            value={optimizer}
            options={[
              { value: 'adam', label: 'Adam' },
              { value: 'sgd', label: 'SGD' },
            ]}
            onChange={setOptimizer}
          />
          <Slider
            label={tr({ ja: '学習率', en: 'Learning rate' })}
            value={lrExp}
            min={-3}
            max={0}
            step={0.05}
            onChange={setLrExp}
            format={(v) => Math.pow(10, v).toPrecision(2)}
          />
          <Slider
            label={tr({ ja: '1 フレームのエポック数', en: 'Epochs per frame' })}
            value={perFrame}
            min={1}
            max={20}
            onChange={setPerFrame}
          />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {playing ? (
            <Button variant="primary" onClick={() => setPlaying(false)}>
              ⏸ {tr({ ja: '一時停止', en: 'Pause' })}
            </Button>
          ) : (
            <Button variant="primary" onClick={() => setPlaying(true)}>
              ▶ {tr({ ja: '学習開始', en: 'Train' })}
            </Button>
          )}
          <Button
            onClick={() => {
              setPlaying(false)
              runEpochs(1)
            }}
          >
            ▶︎| {tr({ ja: '1 エポック', en: 'Step 1 epoch' })}
          </Button>
          <Button onClick={() => setSeed((s) => s + 1)}>⏮ {tr({ ja: 'リセット（初期値を変更）', en: 'Reset (new init)' })}</Button>
          <span className="ml-auto text-sm tabular-nums text-slate-600 dark:text-slate-400">
            {tr({ ja: 'エポック', en: 'Epoch' })} {snap?.epoch ?? 0} ・ {tr({ ja: '損失', en: 'loss' })}{' '}
            {snap ? snap.loss.toFixed(4) : '–'} ・ {tr({ ja: '正解率', en: 'accuracy' })}{' '}
            {snap ? `${(snap.accuracy * 100).toFixed(1)}%` : '–'}
          </span>
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title={tr({ ja: '決定境界', en: 'Decision boundary' })}>
          <Heatmap
            net={snap?.net ?? null}
            data={data}
            label={tr({ ja: '決定境界のヒートマップとデータ点', en: 'Decision boundary heatmap with data points' })}
          />
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <li className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded-full bg-orange-800" aria-hidden="true" />
              {tr({ ja: 'クラス 1（丸・橙の領域）', en: 'Class 1 (circle, orange region)' })}
            </li>
            <li className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rotate-45 bg-blue-900" aria-hidden="true" />
              {tr({ ja: 'クラス 0（ひし形・青の領域）', en: 'Class 0 (diamond, blue region)' })}
            </li>
          </ul>
        </Panel>
        <Panel title={tr({ ja: '訓練損失（交差エントロピー）', en: 'Training loss (cross-entropy)' })}>
          <div className="h-72 w-full">
            <ResponsiveContainer>
              <LineChart data={chartData} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.35} />
                <XAxis dataKey="epoch" type="number" domain={['dataMin', 'dataMax']} stroke="#94a3b8" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 'auto']} stroke="#94a3b8" tick={{ fontSize: 12 }} width={44} tickFormatter={(v: number) => v.toFixed(2)} />
                <Tooltip
                  formatter={(v) => (typeof v === 'number' ? v.toFixed(4) : String(v))}
                  labelFormatter={(l) => `${tr({ ja: 'エポック', en: 'Epoch' })} ${String(l)}`}
                  contentStyle={{ backgroundColor: 'rgba(15,23,42,0.92)', border: 'none', borderRadius: 8, color: '#f1f5f9' }}
                />
                <Line
                  type="monotone"
                  dataKey="loss"
                  name={tr({ ja: '損失', en: 'Loss' })}
                  stroke="#6366f1"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      <Panel title={tr({ ja: 'ネットワークの中身', en: 'Inside the network' })}>
        <NetworkDiagram
          net={snap?.net ?? null}
          label={tr({ ja: 'ニューロンと重みのネットワーク図', en: 'Network diagram of neurons and weights' })}
        />
        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <li className="flex items-center gap-2">
            <span className="inline-block h-1 w-6 rounded bg-indigo-600" aria-hidden="true" />
            {tr({ ja: '正の重み（太いほど絶対値が大きい）', en: 'Positive weight (thicker = larger magnitude)' })}
          </li>
          <li className="flex items-center gap-2">
            <span className="inline-block h-1 w-6 rounded bg-rose-600" aria-hidden="true" />
            {tr({ ja: '負の重み', en: 'Negative weight' })}
          </li>
        </ul>
      </Panel>

      <Panel title={tr({ ja: '解説', en: 'Explanation' })}>
        <Prose>{tr<ReactNode>({ ja: <ExplainJa />, en: <ExplainEn /> })}</Prose>
      </Panel>
    </div>
  )
}

function ExplainJa() {
  return (
    <>
      <h3>順伝播</h3>
      <p>入力 x を各層で「重み付き和 + バイアス → 活性化関数」と変換して出力まで流します。出力はシグモイドで「クラス 1 である確率 p」にします。</p>
      <pre className="overflow-x-auto">{`z⁽ˡ⁾ = W⁽ˡ⁾ a⁽ˡ⁻¹⁾ + b⁽ˡ⁾
a⁽ˡ⁾ = φ(z⁽ˡ⁾)        （出力層は φ = シグモイド σ）`}</pre>
      <h3>損失</h3>
      <p>正解ラベル y ∈ {'{0, 1}'} に対し、予測 p が外れているほど大きくなる二値交差エントロピーを全データで平均します。</p>
      <pre className="overflow-x-auto">{`L = −(1/N) Σ [ y log p + (1−y) log(1−p) ]`}</pre>
      <h3>誤差逆伝播（連鎖律）</h3>
      <p>
        損失を各重みで微分するには、出力側から入力側へ向かって連鎖律で誤差 δ を伝えます。シグモイド + 交差エントロピーでは出力層の δ が p − y という簡単な形になります。
        得られた勾配で SGD（w ← w − η∂L/∂w）または Adam により重みを更新するのが 1 エポックです。
      </p>
      <pre className="overflow-x-auto">{`δ⁽ᴸ⁾ = p − y
δ⁽ˡ⁾ = (W⁽ˡ⁺¹⁾ᵀ δ⁽ˡ⁺¹⁾) ⊙ φ′(z⁽ˡ⁾)
∂L/∂W⁽ˡ⁾ = δ⁽ˡ⁾ a⁽ˡ⁻¹⁾ᵀ ,   ∂L/∂b⁽ˡ⁾ = δ⁽ˡ⁾`}</pre>
      <h3>なぜ非線形の活性化関数が必要か</h3>
      <p>
        活性化関数が線形（恒等）だと、何層重ねても全体は 1 つの線形変換 W₂(W₁x) = (W₂W₁)x にまとまり、決定境界は直線のままです。
        そのため XOR や渦巻きは学習できません。上の設定で「データ = 2 つの渦巻き」「活性化 = 線形」にするか、「隠れ層 = 0」にして試してみてください。
        tanh や ReLU を入れると、境界を曲げて折り重ねられるようになり、層とニューロンを増やすほど複雑な形を表現できます。
      </p>
      <p>
        ただし表現できることと学習できることは別です。渦巻きは隠れ層 2〜3 層・ニューロン 6〜8 個・Adam でエポックを多めに回すと解けることが多いですが、初期値によっては失敗します（リセットで初期値を変えられます）。
      </p>
    </>
  )
}

function ExplainEn() {
  return (
    <>
      <h3>Forward pass</h3>
      <p>The input x flows through each layer as “weighted sum + bias → activation”. The output uses a sigmoid to give the probability p of class 1.</p>
      <pre className="overflow-x-auto">{`z⁽ˡ⁾ = W⁽ˡ⁾ a⁽ˡ⁻¹⁾ + b⁽ˡ⁾
a⁽ˡ⁾ = φ(z⁽ˡ⁾)        (φ = sigmoid σ in the output layer)`}</pre>
      <h3>Loss</h3>
      <p>For labels y ∈ {'{0, 1}'}, binary cross-entropy grows the further the prediction p is from the truth. It is averaged over the dataset.</p>
      <pre className="overflow-x-auto">{`L = −(1/N) Σ [ y log p + (1−y) log(1−p) ]`}</pre>
      <h3>Backpropagation (chain rule)</h3>
      <p>
        To differentiate the loss with respect to every weight, the error δ is passed from the output back to the input using the chain rule.
        With sigmoid + cross-entropy the output δ is simply p − y. Updating the weights with those gradients (SGD: w ← w − η∂L/∂w, or Adam) is one epoch.
      </p>
      <pre className="overflow-x-auto">{`δ⁽ᴸ⁾ = p − y
δ⁽ˡ⁾ = (W⁽ˡ⁺¹⁾ᵀ δ⁽ˡ⁺¹⁾) ⊙ φ′(z⁽ˡ⁾)
∂L/∂W⁽ˡ⁾ = δ⁽ˡ⁾ a⁽ˡ⁻¹⁾ᵀ ,   ∂L/∂b⁽ˡ⁾ = δ⁽ˡ⁾`}</pre>
      <h3>Why non-linear activations are needed</h3>
      <p>
        With linear (identity) activations, any number of layers collapses into one linear map, W₂(W₁x) = (W₂W₁)x, so the decision boundary stays a straight line
        and XOR or spirals cannot be learned. Try “Two spirals” with “Linear” activation, or set hidden layers to 0.
        With tanh or ReLU the boundary can bend and fold, and more layers and neurons let it express more complex shapes.
      </p>
      <p>
        Being able to represent something is not the same as being able to learn it. Spirals are often solved with 2–3 hidden layers, 6–8 neurons and Adam over many epochs, but a bad initialization can fail (use reset to try another one).
      </p>
    </>
  )
}
