import { useMemo, useState } from 'react'
import { useI18n } from '../../i18n'
import { Button, Panel, Prose, Select, Slider } from '../../components/ui'
import { PlaybackControls, useStepper } from '../../components/playback'
import { ALGORITHM_IDS, makeInput, runSort, type AlgorithmId, type InputPreset } from './algorithms'
import { ALGORITHM_INFO } from './info'
import { RaceChart } from './RaceChart'
import { SortBars, SortLegend } from './SortBars'

export default function SortingPage() {
  const { tr } = useI18n()
  const [algorithm, setAlgorithm] = useState<AlgorithmId>('bubble')
  const [size, setSize] = useState(24)
  const [preset, setPreset] = useState<InputPreset>('shuffle')
  const [input, setInput] = useState(() => makeInput(24, 'shuffle'))
  const [showRace, setShowRace] = useState(false)

  const results = useMemo(() => {
    const entries = ALGORITHM_IDS.map((id) => [id, runSort(id, input)] as const)
    return Object.fromEntries(entries) as Record<AlgorithmId, ReturnType<typeof runSort>>
  }, [input])
  const steps = results[algorithm]

  const stepper = useStepper(steps.length, 6)
  const step = steps[Math.min(stepper.index, steps.length - 1)]
  const info = ALGORITHM_INFO[algorithm]

  const regenerate = (nextSize: number, nextPreset: InputPreset) => {
    setSize(nextSize)
    setPreset(nextPreset)
    setInput(makeInput(nextSize, nextPreset))
    stepper.reset()
  }

  const presets: { value: InputPreset; label: string }[] = [
    { value: 'shuffle', label: tr({ ja: 'シャッフル', en: 'Shuffle' }) },
    { value: 'nearly', label: tr({ ja: 'ほぼ整列済み', en: 'Nearly sorted' }) },
    { value: 'reversed', label: tr({ ja: '逆順', en: 'Reversed' }) },
  ]

  return (
    <div className="space-y-6 pb-12">
      <Panel>
        <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3">
          <Select
            label={tr({ ja: 'アルゴリズム', en: 'Algorithm' })}
            value={algorithm}
            options={ALGORITHM_IDS.map((id) => ({ value: id, label: tr(ALGORITHM_INFO[id].name) }))}
            onChange={(v) => {
              setAlgorithm(v)
              stepper.reset()
            }}
          />
          <Slider
            label={tr({ ja: '要素数', en: 'Size' })}
            value={size}
            min={8}
            max={64}
            onChange={(v) => regenerate(v, preset)}
          />
        </div>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-sm text-slate-600 dark:text-slate-400">{tr({ ja: '入力', en: 'Input' })}</span>
          {presets.map((p) => (
            <Button
              key={p.value}
              variant={preset === p.value ? 'primary' : 'secondary'}
              onClick={() => regenerate(size, p.value)}
            >
              {p.label}
            </Button>
          ))}
          <Button onClick={() => regenerate(size, preset)}>
            🔀 {tr({ ja: '作り直す', en: 'Regenerate' })}
          </Button>
        </div>

        <SortBars step={step} max={size} />
        <div className="mt-2">
          <SortLegend showPivot={algorithm === 'quick'} />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:max-w-sm">
          <div className="rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800">
            <div className="text-xs text-slate-500">{tr({ ja: '比較回数', en: 'Comparisons' })}</div>
            <div className="text-lg font-semibold tabular-nums">{step.comparisons}</div>
          </div>
          <div className="rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800">
            <div className="text-xs text-slate-500">{tr({ ja: '書き込み回数', en: 'Writes' })}</div>
            <div className="text-lg font-semibold tabular-nums">{step.writes}</div>
          </div>
        </div>

        <p className="mt-3 min-h-12 rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-800" aria-live="polite">
          {tr(step.description)}
        </p>

        <div className="mt-4">
          <PlaybackControls stepper={stepper} />
        </div>
      </Panel>

      <div>
        <Button onClick={() => setShowRace((v) => !v)}>
          🏁 {showRace ? tr({ ja: '比較グラフを隠す', en: 'Hide race chart' }) : tr({ ja: '全アルゴリズムを比較する', en: 'Race all algorithms' })}
        </Button>
      </div>
      {showRace && <RaceChart results={results} />}

      <Panel title={`${tr(info.name)}${tr({ ja: 'の解説', en: ': explained' })}`}>
        <Prose>
          <p>{tr(info.idea)}</p>
          <p>{tr(info.note)}</p>
        </Prose>
      </Panel>

      <Panel title={tr({ ja: '計算量と性質の比較', en: 'Complexity and properties' })}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-2 pr-3 font-medium">{tr({ ja: 'アルゴリズム', en: 'Algorithm' })}</th>
                <th className="py-2 pr-3 font-medium">{tr({ ja: '最良', en: 'Best' })}</th>
                <th className="py-2 pr-3 font-medium">{tr({ ja: '平均', en: 'Average' })}</th>
                <th className="py-2 pr-3 font-medium">{tr({ ja: '最悪', en: 'Worst' })}</th>
                <th className="py-2 pr-3 font-medium">{tr({ ja: '追加メモリ', en: 'Space' })}</th>
                <th className="py-2 font-medium">{tr({ ja: '安定性', en: 'Stable' })}</th>
              </tr>
            </thead>
            <tbody>
              {ALGORITHM_IDS.map((id) => {
                const a = ALGORITHM_INFO[id]
                return (
                  <tr
                    key={id}
                    className={`border-t border-slate-200 dark:border-slate-800 ${id === algorithm ? 'bg-indigo-50 font-medium dark:bg-indigo-950/40' : ''}`}
                  >
                    <td className="py-2 pr-3">{tr(a.name)}</td>
                    <td className="py-2 pr-3 font-mono">{a.best}</td>
                    <td className="py-2 pr-3 font-mono">{a.average}</td>
                    <td className="py-2 pr-3 font-mono">{a.worst}</td>
                    <td className="py-2 pr-3 font-mono">{a.space}</td>
                    <td className="py-2">
                      {a.stable ? tr({ ja: '安定', en: 'Stable' }) : tr({ ja: '不安定', en: 'Unstable' })}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
          {tr({
            ja: '安定なソートは、同じ値を持つ要素の元の順序を保ちます。n は要素数です。',
            en: 'A stable sort keeps equal elements in their original order. n is the number of elements.',
          })}
        </p>
      </Panel>
    </div>
  )
}
