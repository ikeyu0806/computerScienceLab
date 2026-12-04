import { useI18n } from '../../i18n'
import { HEADS, type HeadId, type HeadResult } from './attention'
import { HEAD_INFO } from './headInfo'
import { CELL_COLOR } from './shading'

interface Props {
  results: Record<HeadId, HeadResult>
  causal: boolean
  selected: string
  onSelect: (id: HeadId) => void
}

function MiniHeat({ weights, causal }: { weights: number[][]; causal: boolean }) {
  const n = weights.length
  const c = 100 / n
  return (
    <svg viewBox="0 0 100 100" className="block w-full" aria-hidden="true">
      <rect width="100" height="100" className="fill-slate-100 dark:fill-slate-800" />
      {weights.map((row, i) =>
        row.map((w, j) =>
          causal && j > i ? (
            <rect key={`${i}-${j}`} x={j * c} y={i * c} width={c} height={c} className="fill-slate-300/60 dark:fill-slate-600/50" />
          ) : (
            <rect key={`${i}-${j}`} x={j * c} y={i * c} width={c} height={c} fill={CELL_COLOR} fillOpacity={w} />
          ),
        ),
      )}
    </svg>
  )
}

export default function MiniGrid({ results, causal, selected, onSelect }: Props) {
  const { tr } = useI18n()
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {HEADS.map((h) => {
        const info = HEAD_INFO[h.id]
        const active = selected === h.id
        return (
          <li key={h.id}>
            <button
              type="button"
              onClick={() => onSelect(h.id)}
              aria-pressed={active}
              className={`w-full rounded-lg border p-2 text-left transition-colors ${
                active
                  ? 'border-indigo-600 ring-2 ring-indigo-300 dark:border-indigo-400 dark:ring-indigo-800'
                  : 'border-slate-200 hover:border-slate-400 dark:border-slate-700 dark:hover:border-slate-500'
              }`}
            >
              <MiniHeat weights={results[h.id].weights} causal={causal} />
              <span className="mt-1.5 block text-xs font-medium">{tr(info.name)}</span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                {h.kind === 'designed'
                  ? tr({ ja: '手で設計', en: 'hand-designed' })
                  : tr({ ja: 'ランダム（未学習）', en: 'random (untrained)' })}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
