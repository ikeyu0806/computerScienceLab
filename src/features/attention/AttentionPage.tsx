import { useMemo, useState } from 'react'
import { useI18n } from '../../i18n'
import { Badge, Button, Panel, Select, Slider } from '../../components/ui'
import {
  HEADS,
  MAX_TOKENS,
  averageWeights,
  computeAll,
  embedTokens,
  headStats,
  tokenize,
  type HeadId,
} from './attention'
import AttentionHeatmap from './AttentionHeatmap'
import Explanation from './Explanation'
import { AVG_INFO, HEAD_INFO } from './headInfo'
import MiniGrid from './MiniGrid'
import StepThrough from './StepThrough'
import TokenArcs from './TokenArcs'

type HeadChoice = HeadId | 'avg'

const OLSSON = 'https://transformer-circuits.pub/2022/in-context-learning-and-induction-heads/index.html'

const DEFAULT_TEXT = {
  ja: '私 は 猫 が 好き だ 。 猫 は 魚 も 好き だ',
  en: 'the cat sat on the mat because the cat was tired',
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="inline-flex items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-indigo-600" />
      {label}
    </label>
  )
}

export default function AttentionPage() {
  const { tr, lang } = useI18n()
  const [custom, setCustom] = useState<string | null>(null)
  const [headChoice, setHeadChoice] = useState<HeadChoice>('prev')
  const [causal, setCausal] = useState(false)
  const [scale, setScale] = useState(true)
  const [sharpness, setSharpness] = useState(1)
  const [selected, setSelected] = useState(7)
  const [hoverRow, setHoverRow] = useState<number | null>(null)

  const text = custom ?? DEFAULT_TEXT[lang]
  const tokens = useMemo(() => tokenize(text), [text])
  const n = tokens.length
  const x = useMemo(() => embedTokens(tokens), [tokens])
  const opts = useMemo(() => ({ causal, scale, sharpness }), [causal, scale, sharpness])
  const results = useMemo(() => computeAll(x, opts), [x, opts])

  const query = Math.max(0, Math.min(selected, n - 1))
  const active = hoverRow ?? query
  const stepHead: HeadId = headChoice === 'avg' ? 'prev' : headChoice
  const heatWeights = useMemo(
    () => (headChoice === 'avg' ? averageWeights(HEADS.map((h) => results[h.id])) : results[headChoice].weights),
    [headChoice, results],
  )
  const stats = useMemo(() => headStats(heatWeights), [heatWeights])
  const info = headChoice === 'avg' ? AVG_INFO : HEAD_INFO[headChoice]
  const isRandom = headChoice !== 'avg' && HEADS.find((h) => h.id === headChoice)?.kind === 'random'
  const isDesigned = headChoice !== 'avg' && !isRandom

  const headOptions: { value: HeadChoice; label: string }[] = [
    ...HEADS.map((h) => ({
      value: h.id as HeadChoice,
      label: `${tr(HEAD_INFO[h.id].name)}${h.kind === 'random' ? tr({ ja: '（ランダム）', en: ' (random)' }) : tr({ ja: '（設計）', en: ' (designed)' })}`,
    })),
    { value: 'avg', label: tr(AVG_INFO.name) },
  ]

  return (
    <div className="space-y-6">
      <Panel title={tr({ ja: '文とヘッドを選ぶ', en: 'Choose a sentence and a head' })}>
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm text-slate-600 dark:text-slate-400" htmlFor="attn-text">
              {tr({
                ja: `文（空白で区切ったトークン。最大 ${MAX_TOKENS} 個）`,
                en: `Sentence (whitespace-separated tokens, up to ${MAX_TOKENS})`,
              })}
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id="attn-text"
                value={text}
                onChange={(e) => setCustom(e.target.value)}
                className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <Button onClick={() => setCustom(null)} disabled={custom === null}>
                {tr({ ja: '例に戻す', en: 'Reset example' })}
              </Button>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {tr({
                ja: '簡略化: トークン化は空白で区切るだけです。同じ文字列は同じ埋め込みになります（大文字小文字は区別しません）。',
                en: 'Simplification: tokenization just splits on whitespace. Identical strings share one embedding (case-insensitive).',
              })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Select label={tr({ ja: 'ヘッド', en: 'Head' })} value={headChoice} options={headOptions} onChange={setHeadChoice} />
            <Check label={tr({ ja: '因果マスク', en: 'Causal mask' })} checked={causal} onChange={setCausal} />
            <Check label={tr({ ja: '√d_k でスケール', en: 'Scale by √d_k' })} checked={scale} onChange={setScale} />
            <Slider
              label={tr({ ja: '設計ヘッドの鋭さ', en: 'Designed-head sharpness' })}
              value={sharpness}
              min={0.25}
              max={2}
              step={0.05}
              onChange={setSharpness}
              format={(v) => `×${v.toFixed(2)}`}
            />
          </div>
          <div className="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span className="font-semibold">{tr(info.name)}</span>
              {isDesigned && <Badge>{tr({ ja: '手で設計した射影', en: 'hand-designed projection' })}</Badge>}
              {isRandom && <Badge>{tr({ ja: 'ランダム（未学習の重み）', en: 'random (untrained) weights' })}</Badge>}
            </div>
            <p className="text-slate-700 dark:text-slate-300">{tr(info.desc)}</p>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {tr({
                ja: '学習済みモデルではありません。設計ヘッドは、解釈可能性の研究で報告されているパターン（直前のトークン、同じトークン、先頭トークンなど）を説明するために手で作ったもので、実モデルの重みではありません。参考: ',
                en: 'No trained model is used. The designed heads are hand-built to illustrate patterns reported in interpretability research (previous token, same token, first token and so on); they are not real model weights. See ',
              })}
              <a
                href={OLSSON}
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 underline dark:text-indigo-400"
              >
                In-context Learning and Induction Heads (Olsson et al., 2022)
              </a>
              {tr({ ja: '。', en: '.' })}
            </p>
          </div>
        </div>
      </Panel>

      {n === 0 ? (
        <Panel>{tr({ ja: 'トークンがありません。文を入力してください。', en: 'No tokens. Enter a sentence.' })}</Panel>
      ) : (
        <>
          <Panel title={tr({ ja: 'アテンションの重み（1 行 = 1 つのクエリの確率分布）', en: 'Attention weights (one row = one query’s distribution)' })}>
            <AttentionHeatmap
              tokens={tokens}
              weights={heatWeights}
              causal={causal}
              selected={query}
              onSelect={setSelected}
              onHoverRow={setHoverRow}
            />
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              {tr({
                ja: `この設定の平均: 各行の最大重み ${stats.meanMax.toFixed(2)}、エントロピー ${stats.meanEntropy.toFixed(2)} nat（一様なら ${Math.log(n).toFixed(2)}）。各行の合計は 1 です。`,
                en: `Averages for this setting: max weight per row ${stats.meanMax.toFixed(2)}, entropy ${stats.meanEntropy.toFixed(2)} nat (uniform would be ${Math.log(n).toFixed(2)}). Every row sums to 1.`,
              })}
            </p>
          </Panel>

          <Panel title={tr({ ja: 'クエリから各トークンへ', en: 'From a query to every token' })}>
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <Select
                label={tr({ ja: 'クエリトークン', en: 'Query token' })}
                value={String(query)}
                options={tokens.map((t, i) => ({ value: String(i), label: `${i + 1}. ${t}` }))}
                onChange={(v) => setSelected(Number(v))}
              />
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {tr({
                  ja: '線の太さが重みに比例します。数値は各トークンへの重みです。',
                  en: 'Line thickness is proportional to the weight. Numbers are the weight on each token.',
                })}
              </span>
            </div>
            <TokenArcs tokens={tokens} weights={heatWeights[active]} query={active} causal={causal} />
          </Panel>

          <Panel title={tr({ ja: '1 トークン分の計算をたどる', en: 'Step through one token’s computation' })}>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <span className="text-sm">
                {tr({ ja: 'ヘッド: ', en: 'Head: ' })}
                <strong>{tr(HEAD_INFO[stepHead].name)}</strong>
                {headChoice === 'avg' &&
                  tr({
                    ja: '（平均は 1 つの計算ではないので、代わりにこのヘッドを表示）',
                    en: ' (an average is not a single computation, so this head is shown instead)',
                  })}
              </span>
              <span className="text-sm">
                {tr({ ja: 'クエリ: ', en: 'Query: ' })}
                <strong>{`${query + 1}. ${tokens[query]}`}</strong>
              </span>
            </div>
            <StepThrough tokens={tokens} result={results[stepHead]} query={query} causal={causal} scale={scale} />
          </Panel>

          <Panel title={tr({ ja: 'ヘッドの比較（クリックで選択）', en: 'Compare heads (click to select)' })}>
            <MiniGrid
              results={results}
              causal={causal}
              selected={headChoice}
              onSelect={setHeadChoice}
            />
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              {tr({
                ja: '同じ文でも、ヘッドごとに別の分布になります。上の 4 つは手で設計、下の 2 つ（ランダム）は未学習の乱数です。',
                en: 'The same sentence gives a different distribution per head. Four are hand-designed; the two random ones use untrained noise.',
              })}
            </p>
          </Panel>

          <Panel title={tr({ ja: '解説', en: 'Explanation' })}>
            <Explanation x={x} causal={causal} sharpness={sharpness} />
          </Panel>
        </>
      )}
    </div>
  )
}
