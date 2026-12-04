import { useI18n } from '../../i18n'
import type { SortStep } from './algorithms'

type BarState = 'default' | 'compared' | 'written' | 'sorted' | 'pivot'

const FILL: Record<BarState, string> = {
  default: 'fill-slate-400 dark:fill-slate-500',
  compared: 'fill-sky-500 dark:fill-sky-400',
  written: 'fill-rose-500 dark:fill-rose-400',
  sorted: 'fill-emerald-500 dark:fill-emerald-400',
  pivot: 'fill-violet-500 dark:fill-violet-400',
}

const W = 640
const H = 240
const MARKER_H = 18

/** 配列を SVG の棒グラフで描く。色に加えて棒の下の記号でも状態を示す */
export function SortBars({ step, max }: { step: SortStep; max: number }) {
  const { tr } = useI18n()
  const n = step.array.length
  const slot = W / n
  const barW = slot * 0.8
  const chartH = H - MARKER_H
  const showValues = n <= 24
  const compared = new Set(step.compared)
  const written = new Set(step.written)
  const sorted = new Set(step.sorted)

  const stateOf = (i: number): BarState => {
    if (written.has(i)) return 'written'
    if (compared.has(i)) return 'compared'
    if (step.pivot === i) return 'pivot'
    if (sorted.has(i)) return 'sorted'
    return 'default'
  }

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label={tr({ ja: 'ソート中の配列を棒の高さで表した図', en: 'Bar chart of the array being sorted' })}
    >
      {step.array.map((v, i) => {
        const h = Math.max(2, (v / max) * (chartH - 14))
        const x = i * slot + (slot - barW) / 2
        const state = stateOf(i)
        const cx = x + barW / 2
        return (
          <g key={i}>
            <rect x={x} y={chartH - h} width={barW} height={h} rx={Math.min(3, barW / 4)} className={FILL[state]} />
            {showValues && (
              <text
                x={cx}
                y={chartH - h - 3}
                textAnchor="middle"
                fontSize={Math.min(12, slot * 0.5)}
                className="fill-slate-600 dark:fill-slate-300"
              >
                {v}
              </text>
            )}
            {state === 'compared' && <circle cx={cx} cy={chartH + 9} r={Math.min(4, barW / 2)} className={FILL.compared} />}
            {state === 'written' && (
              <path
                d={`M${cx} ${chartH + 4} l${Math.min(5, barW / 2)} 9 h${-2 * Math.min(5, barW / 2)} z`}
                className={FILL.written}
              />
            )}
            {state === 'pivot' && (
              <rect
                x={cx - Math.min(4, barW / 2)}
                y={chartH + 5}
                width={2 * Math.min(4, barW / 2)}
                height={2 * Math.min(4, barW / 2)}
                transform={`rotate(45 ${cx} ${chartH + 9})`}
                className={FILL.pivot}
              />
            )}
          </g>
        )
      })}
    </svg>
  )
}

export function SortLegend({ showPivot }: { showPivot: boolean }) {
  const { tr } = useI18n()
  const items: { state: BarState; symbol: string; label: string }[] = [
    { state: 'compared', symbol: '●', label: tr({ ja: '比較中', en: 'Comparing' }) },
    { state: 'written', symbol: '▲', label: tr({ ja: '交換・書き込み', en: 'Swapped / written' }) },
    { state: 'sorted', symbol: '■', label: tr({ ja: '整列済み・確定', en: 'Sorted / final' }) },
  ]
  if (showPivot) items.push({ state: 'pivot', symbol: '◆', label: tr({ ja: 'ピボット', en: 'Pivot' }) })
  items.push({ state: 'default', symbol: '■', label: tr({ ja: '未処理', en: 'Untouched' }) })
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
      {items.map((it) => (
        <li key={it.state} className="inline-flex items-center gap-1.5">
          <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
            <rect width="10" height="10" rx="2" className={FILL[it.state]} />
          </svg>
          <span aria-hidden="true">{it.symbol}</span>
          {it.label}
        </li>
      ))}
    </ul>
  )
}
