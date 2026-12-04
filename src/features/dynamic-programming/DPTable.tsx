import { useI18n } from '../../i18n'
import { Panel } from '../../components/ui'
import { PlaybackControls, type Stepper } from '../../components/playback'
import type { DPResult } from './dp'

const key = (r: number, c: number) => `${r},${c}`

function Legend({ swatch, label }: { swatch: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
      <span className={`inline-block h-4 w-4 rounded-sm ${swatch}`} aria-hidden="true" />
      {label}
    </span>
  )
}

/** DP テーブル + 漸化式の説明 + 再生コントロール */
export function DPPlayer({ result, stepper, caption }: { result: DPResult; stepper: Stepper; caption?: string }) {
  const { tr } = useI18n()
  const index = Math.min(stepper.index, result.steps.length - 1)
  const step = result.steps[index]
  const deps = new Set(step.deps.map((d) => key(d.r, d.c)))
  const path = new Set(step.path.map((d) => key(d.r, d.c)))
  const cur = step.cell ? key(step.cell.r, step.cell.c) : null

  const phaseLabel = {
    init: tr({ ja: '初期化', en: 'Initialise' }),
    fill: tr({ ja: 'テーブルを埋める', en: 'Fill the table' }),
    trace: tr({ ja: 'トレースバック', en: 'Traceback' }),
    done: tr({ ja: '完了', en: 'Done' }),
  }[step.phase]

  return (
    <Panel>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300">
          {phaseLabel}
        </span>
        <span className="text-slate-500">
          {tr({ ja: `ステップ ${index + 1} / ${result.steps.length}`, en: `Step ${index + 1} / ${result.steps.length}` })}
        </span>
      </div>
      <div className="overflow-x-auto pb-2">
        <table className="border-separate border-spacing-0.5 text-center text-sm">
          <thead>
            <tr>
              <th className="px-1" />
              {result.colLabels.map((l, c) => (
                <th key={c} className="min-w-9 px-1 text-xs font-medium text-slate-500">
                  {l}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.table.map((row, r) => (
              <tr key={r}>
                <th className="whitespace-nowrap pr-2 text-right text-xs font-medium text-slate-500">{result.rowLabels[r]}</th>
                {row.map((v, c) => {
                  const k = key(r, c)
                  const shown = result.fillStep[r][c] >= 0 && result.fillStep[r][c] <= index
                  let cls = shown
                    ? 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
                    : 'border-slate-100 bg-slate-50 text-transparent dark:border-slate-800 dark:bg-slate-800/40'
                  if (path.has(k)) cls = 'border-emerald-600 bg-emerald-100 font-semibold dark:border-emerald-400 dark:bg-emerald-900/50'
                  if (deps.has(k)) cls = 'border-dashed border-amber-600 bg-amber-100 dark:border-amber-400 dark:bg-amber-900/50'
                  if (k === cur) cls = 'border-indigo-600 bg-indigo-500 font-bold text-white dark:border-indigo-300'
                  return (
                    <td
                      key={c}
                      className={`h-9 min-w-9 rounded border-2 px-1 tabular-nums ${cls}`}
                      aria-current={k === cur ? 'true' : undefined}
                    >
                      {shown || k === cur ? v : ''}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {caption && <p className="mt-1 text-xs text-slate-500">{caption}</p>}
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
        <Legend swatch="border-2 border-indigo-600 bg-indigo-500" label={tr({ ja: '今回の注目セル（濃い塗り）', en: 'Current cell (solid)' })} />
        <Legend
          swatch="border-2 border-dashed border-amber-600 bg-amber-100 dark:bg-amber-900/50"
          label={tr({ ja: '参照するセル（破線の枠）', en: 'Cells it depends on (dashed)' })}
        />
        <Legend
          swatch="border-2 border-emerald-600 bg-emerald-100 dark:bg-emerald-900/50"
          label={tr({ ja: 'トレースバックの経路（緑の枠・太字）', en: 'Traceback path (green, bold)' })}
        />
        <Legend swatch="border-2 border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40" label={tr({ ja: '未計算（空欄）', en: 'Not computed yet (blank)' })} />
      </div>
      <p className="mt-3 rounded-md bg-slate-50 px-3 py-2 font-mono text-sm leading-relaxed dark:bg-slate-800/60" aria-live="polite">
        {tr(step.formula)}
      </p>
      <div className="mt-3">
        <PlaybackControls stepper={stepper} />
      </div>
    </Panel>
  )
}
