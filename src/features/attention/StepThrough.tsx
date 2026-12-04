import { useMemo, type ReactNode } from 'react'
import { useI18n } from '../../i18n'
import { PlaybackControls, useStepper } from '../../components/playback'
import { D_K, type HeadResult } from './attention'
import { fmt, truncate } from './shading'

interface Props {
  tokens: string[]
  result: HeadResult
  query: number
  causal: boolean
  scale: boolean
}

/** 小さな棒グラフ。0 を基線にして上が正、下が負 */
function VecBars({ values, maxAbs, label }: { values: number[]; maxAbs: number; label: string }) {
  const bw = 9
  const h = 34
  const w = values.length * (bw + 2)
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${label}: ${values.map((v) => fmt(v)).join(', ')}`} className="shrink-0">
      <title>{values.map((v) => fmt(v)).join(', ')}</title>
      <line x1="0" x2={w} y1={h / 2} y2={h / 2} className="stroke-slate-300 dark:stroke-slate-600" />
      {values.map((v, i) => {
        const bh = (Math.abs(v) / (maxAbs || 1)) * (h / 2 - 1)
        return (
          <rect
            key={i}
            x={i * (bw + 2) + 1}
            y={v >= 0 ? h / 2 - bh : h / 2}
            width={bw}
            height={Math.max(bh, 0.5)}
            className={v >= 0 ? 'fill-indigo-500' : 'fill-amber-500'}
          />
        )
      })}
    </svg>
  )
}

interface Row {
  label: string
  /** 棒の値。null はマスク */
  value: number | null
  text: string
  highlight?: boolean
}

function ScoreRows({ rows, domain, signed }: { rows: Row[]; domain: number; signed: boolean }) {
  return (
    <ul className="space-y-1">
      {rows.map((r, j) => (
        <li key={j} className="grid grid-cols-[4.5rem_1fr_7.5rem] items-center gap-2 text-sm sm:grid-cols-[6rem_1fr_9rem]">
          <span className={`truncate ${r.highlight ? 'font-semibold text-indigo-600 dark:text-indigo-300' : ''}`} title={r.label}>
            {r.label}
          </span>
          <div className="relative h-3 rounded-sm bg-slate-100 dark:bg-slate-800">
            {r.value === null ? (
              <div
                className="absolute inset-0 rounded-sm"
                style={{ backgroundImage: 'repeating-linear-gradient(45deg, #94a3b8 0 2px, transparent 2px 6px)', opacity: 0.5 }}
              />
            ) : signed ? (
              <>
                <div className="absolute inset-y-0 left-1/2 w-px bg-slate-400" />
                <div
                  className={`absolute inset-y-0 ${r.value >= 0 ? 'bg-indigo-500' : 'bg-amber-500'}`}
                  style={
                    r.value >= 0
                      ? { left: '50%', width: `${Math.min(50, (r.value / domain) * 50)}%` }
                      : { right: '50%', width: `${Math.min(50, (-r.value / domain) * 50)}%` }
                  }
                />
              </>
            ) : (
              <div className="absolute inset-y-0 left-0 bg-indigo-500" style={{ width: `${Math.min(100, (r.value / domain) * 100)}%` }} />
            )}
          </div>
          <span className="text-right text-xs tabular-nums text-slate-600 dark:text-slate-400">{r.text}</span>
        </li>
      ))}
    </ul>
  )
}

export default function StepThrough({ tokens, result, query: i, causal, scale }: Props) {
  const { tr } = useI18n()
  const stepper = useStepper(6, 3)
  const n = tokens.length
  const rootDk = Math.sqrt(D_K)

  const content = useMemo(() => {
    const { q, k, v, raw, scaled, masked, weights, output } = result
    const keyRows = (f: (j: number) => Row): Row[] => Array.from({ length: n }, (_, j) => f(j))
    const label = (j: number) => `${j + 1}. ${truncate(tokens[j], 8)}`
    const finiteMax = (xs: number[]) => Math.max(1e-9, ...xs.filter(Number.isFinite).map(Math.abs))
    return { q, k, v, raw: raw[i], scaled: scaled[i], masked: masked[i], w: weights[i], out: output[i], keyRows, label, finiteMax }
  }, [result, tokens, i, n])

  const { q, k, v, raw, scaled, masked, w, out, keyRows, label, finiteMax } = content
  const qi = q[i]
  const vecMax = Math.max(finiteMax(qi), ...k.map(finiteMax))
  const sumW = w.reduce((a, b) => a + b, 0)
  const tok = tokens[i]

  const titles = [
    tr({ ja: '1. クエリ q と各キー k', en: '1. The query q and every key k' }),
    tr({ ja: '2. 内積 q·k', en: '2. Dot products q·k' }),
    tr({ ja: '3. √d_k で割る', en: '3. Divide by √d_k' }),
    tr({ ja: '4. マスクをかける', en: '4. Apply the mask' }),
    tr({ ja: '5. softmax で重みにする', en: '5. Softmax into weights' }),
    tr({ ja: '6. V の重み付き和', en: '6. Weighted sum of V' }),
  ]

  let explain: ReactNode
  let body: ReactNode
  switch (stepper.index) {
    case 0:
      explain = tr({
        ja: `トークン「${tok}」の q（${D_K} 次元）と、各トークンの k を並べます。棒は各次元の値（上が正、下が負）。q が k とどれだけ同じ向きかを次の段階で測ります。`,
        en: `Here is q (${D_K} dimensions) for the token “${tok}” and the k of every token. Bars show each dimension (up is positive, down is negative). The next step measures how well q lines up with each k.`,
      })
      body = (
        <div className="space-y-2">
          <div className="flex items-center gap-3 rounded-md bg-indigo-50 p-2 dark:bg-indigo-950/40">
            <span className="w-16 text-sm font-semibold sm:w-24">q ({truncate(tok, 6)})</span>
            <VecBars values={qi} maxAbs={vecMax} label="q" />
          </div>
          <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
            {k.map((kj, j) => (
              <li key={j} className="flex items-center gap-3 text-sm">
                <span className="w-16 truncate sm:w-24" title={tokens[j]}>
                  k {label(j)}
                </span>
                <VecBars values={kj} maxAbs={vecMax} label={`k ${tokens[j]}`} />
              </li>
            ))}
          </ul>
        </div>
      )
      break
    case 1: {
      const dm = finiteMax(raw)
      explain = tr({
        ja: `q と各 k の内積。値が大きいほど「向きが近い」ので、そのトークンの v を多く混ぜることになります。例: q·k（${tokens[0]}）= ${fmt(raw[0])}。`,
        en: `The dot product of q with every k. A larger value means the vectors point in a similar direction, so that token's v will be mixed in more. For example q·k(${tokens[0]}) = ${fmt(raw[0])}.`,
      })
      body = <ScoreRows signed domain={dm} rows={keyRows((j) => ({ label: label(j), value: raw[j], text: fmt(raw[j]), highlight: j === i }))} />
      break
    }
    case 2: {
      const dm = finiteMax(raw)
      explain = scale
        ? tr({
            ja: `各スコアを √d_k = √${D_K} ≈ ${fmt(rootDk)} で割ります。d_k が大きいほど内積の値のばらつきが大きくなり、softmax が極端な値に張り付くのを防ぐためです。`,
            en: `Each score is divided by √d_k = √${D_K} ≈ ${fmt(rootDk)}. Dot products spread out as d_k grows, and dividing keeps softmax from saturating.`,
          })
        : tr({
            ja: 'スケーリングがオフなので、スコアはそのまま（÷1）です。上のコントロールでオンにすると √d_k で割られ、分布がなだらかになります。',
            en: 'Scaling is off, so the scores stay as they are (÷1). Turn it on in the controls to divide by √d_k and flatten the distribution.',
          })
      body = (
        <ScoreRows
          signed
          domain={dm}
          rows={keyRows((j) => ({
            label: label(j),
            value: scaled[j],
            text: scale ? `${fmt(raw[j])} ÷ ${fmt(rootDk)} = ${fmt(scaled[j])}` : fmt(scaled[j]),
            highlight: j === i,
          }))}
        />
      )
      break
    }
    case 3: {
      const dm = finiteMax(scaled)
      explain = causal
        ? tr({
            ja: `因果マスクでは、位置 ${i + 1} のクエリは自分より後ろ（未来）のキーを見られません。そのスコアを −∞ にすると、次の softmax で重みがちょうど 0 になります。`,
            en: `With a causal mask, the query at position ${i + 1} cannot see keys after it (the future). Setting those scores to −∞ makes their softmax weight exactly 0.`,
          })
        : tr({
            ja: 'マスクがオフなので、全トークンを見られます（エンコーダ型）。上のコントロールで因果マスクをオンにすると、未来のトークンが −∞ になります。',
            en: 'The mask is off, so every token is visible (encoder style). Turn on the causal mask in the controls to set future tokens to −∞.',
          })
      body = (
        <ScoreRows
          signed
          domain={dm}
          rows={keyRows((j) => ({
            label: label(j),
            value: Number.isFinite(masked[j]) ? masked[j] : null,
            text: Number.isFinite(masked[j]) ? fmt(masked[j]) : '−∞',
            highlight: j === i,
          }))}
        />
      )
      break
    }
    case 4:
      explain = tr({
        ja: `softmax で、スコアを「合計 1 の確率分布」に変えます。大きいスコアほど重みが大きくなり、−∞ は 0 です。この行の合計は ${sumW.toFixed(3)} です。ヒートマップの「${tok}」の行がこれです。`,
        en: `Softmax turns the scores into a probability distribution that sums to 1. Larger scores get larger weights, and −∞ becomes 0. This row sums to ${sumW.toFixed(3)}. It is the “${tok}” row of the heatmap.`,
      })
      body = (
        <div className="space-y-2">
          <ScoreRows
            signed={false}
            domain={Math.max(...w, 1e-9)}
            rows={keyRows((j) => ({ label: label(j), value: w[j], text: w[j].toFixed(3), highlight: j === i }))}
          />
          <p className="text-right text-sm font-semibold tabular-nums">Σ = {sumW.toFixed(3)}</p>
        </div>
      )
      break
    default: {
      const vMax = Math.max(finiteMax(out), ...v.map(finiteMax))
      const contrib = w.map((wj, j) => ({ j, wj })).filter((c) => c.wj >= 0.005).sort((a, b) => b.wj - a.wj)
      explain = tr({
        ja: `最後に、重み × v をすべて足して、トークン「${tok}」の出力ベクトルを作ります（重みが 0.005 未満の項は省略）。注目された位置の v ほど出力に強く混ざります。`,
        en: `Finally, the weighted v vectors are summed into the output vector for “${tok}” (terms with weight below 0.005 are omitted). Positions with more attention contribute more of their v.`,
      })
      body = (
        <div className="space-y-2">
          <ul className="space-y-1">
            {contrib.map(({ j, wj }) => (
              <li key={j} className="flex items-center gap-2 text-sm">
                <span className="w-24 truncate text-xs tabular-nums sm:w-32" title={tokens[j]}>
                  {wj.toFixed(3)} × v {truncate(tokens[j], 6)}
                </span>
                <VecBars values={v[j].map((x) => x * wj)} maxAbs={vMax} label={`${wj.toFixed(3)} × v ${tokens[j]}`} />
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-2 rounded-md bg-indigo-50 p-2 dark:bg-indigo-950/40">
            <span className="w-24 text-sm font-semibold sm:w-32">{tr({ ja: '出力 Σ', en: 'output Σ' })}</span>
            <VecBars values={out} maxAbs={vMax} label="output" />
          </div>
          <p className="break-words text-xs tabular-nums text-slate-600 dark:text-slate-400">[{out.map((x) => fmt(x)).join(', ')}]</p>
        </div>
      )
    }
  }

  return (
    <div className="space-y-4">
      <PlaybackControls stepper={stepper} showSpeed={false} />
      <ol className="flex flex-wrap gap-1.5" aria-label={tr({ ja: 'ステップ', en: 'Steps' })}>
        {titles.map((_, s) => (
          <li key={s}>
            <button
              type="button"
              onClick={() => stepper.setIndex(s)}
              aria-current={s === stepper.index ? 'step' : undefined}
              className={`rounded-full border px-2.5 py-0.5 text-xs transition-colors ${
                s === stepper.index
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-300 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {s + 1}
            </button>
          </li>
        ))}
      </ol>
      <h3 className="text-sm font-semibold">{titles[stepper.index]}</h3>
      <p className="text-sm text-slate-700 dark:text-slate-300">{explain}</p>
      {body}
    </div>
  )
}
