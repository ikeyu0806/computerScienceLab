import { useId, useState } from 'react'
import { useI18n } from '../../i18n'
import { CELL_COLOR, truncate } from './shading'

interface Props {
  tokens: string[]
  weights: number[][]
  causal: boolean
  /** クリックで選んだクエリ行 */
  selected: number
  onSelect: (i: number) => void
  onHoverRow: (i: number | null) => void
}

const LEFT = 84
const TOP = 66

export default function AttentionHeatmap({ tokens, weights, causal, selected, onSelect, onHoverRow }: Props) {
  const { tr } = useI18n()
  const patternId = `hatch-${useId().replace(/:/g, '')}`
  const [hover, setHover] = useState<{ i: number; j: number } | null>(null)
  const n = tokens.length
  const cell = Math.max(26, Math.min(44, Math.floor(560 / n)))
  const width = LEFT + n * cell + 6
  const height = TOP + n * cell + 6
  const showNumbers = cell >= 30

  const focus = (i: number, j: number) => {
    setHover({ i, j })
    onHoverRow(i)
  }
  const blur = () => {
    setHover(null)
    onHoverRow(null)
  }

  const readout = hover
    ? causal && hover.j > hover.i
      ? tr({
          ja: `クエリ「${tokens[hover.i]}」 → キー「${tokens[hover.j]}」: マスクされている（−∞ → 重み 0）`,
          en: `query “${tokens[hover.i]}” → key “${tokens[hover.j]}”: masked (−∞ → weight 0)`,
        })
      : tr({
          ja: `クエリ「${tokens[hover.i]}」 → キー「${tokens[hover.j]}」: 重み ${weights[hover.i][hover.j].toFixed(3)}`,
          en: `query “${tokens[hover.i]}” → key “${tokens[hover.j]}”: weight ${weights[hover.i][hover.j].toFixed(3)}`,
        })
    : tr({
        ja: 'セルにカーソルを重ねる（またはフォーカスする）と、重みの値がここに出ます。行をクリックすると、その行のクエリを選びます。',
        en: 'Hover or focus a cell to read its weight here. Click a row to choose that query token.',
      })

  return (
    <div>
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ minWidth: Math.min(width, 480) }}
          className="mx-auto block w-full max-w-[640px]"
          role="img"
          aria-label={tr({ ja: 'アテンション重みのヒートマップ', en: 'Attention weight heatmap' })}
        >
          <defs>
            <pattern id={patternId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="6" strokeWidth="2" className="stroke-slate-300 dark:stroke-slate-600" />
            </pattern>
          </defs>
          <text x={LEFT - 6} y={14} textAnchor="end" className="fill-slate-500 text-[10px] dark:fill-slate-400">
            {tr({ ja: 'クエリ ↓', en: 'query ↓' })}
          </text>
          <text x={LEFT} y={14} className="fill-slate-500 text-[10px] dark:fill-slate-400">
            {tr({ ja: 'キー →', en: 'key →' })}
          </text>
          {tokens.map((t, j) => (
            <text
              key={`k${j}`}
              transform={`translate(${LEFT + j * cell + cell / 2} ${TOP - 6}) rotate(-40)`}
              className={`text-[11px] ${hover?.j === j ? 'fill-indigo-600 font-semibold dark:fill-indigo-300' : 'fill-slate-700 dark:fill-slate-300'}`}
            >
              <title>{t}</title>
              {truncate(t)}
            </text>
          ))}
          {tokens.map((t, i) => (
            <text
              key={`q${i}`}
              x={LEFT - 6}
              y={TOP + i * cell + cell / 2 + 4}
              textAnchor="end"
              onClick={() => onSelect(i)}
              className={`cursor-pointer text-[11px] ${selected === i || hover?.i === i ? 'fill-indigo-600 font-semibold dark:fill-indigo-300' : 'fill-slate-700 dark:fill-slate-300'}`}
            >
              <title>{t}</title>
              {truncate(t)}
            </text>
          ))}
          {weights.map((row, i) =>
            row.map((w, j) => {
              const masked = causal && j > i
              const x = LEFT + j * cell
              const y = TOP + i * cell
              return (
                <g
                  key={`${i}-${j}`}
                  tabIndex={0}
                  role="button"
                  aria-label={
                    masked
                      ? tr({ ja: `${tokens[i]} から ${tokens[j]}: マスク`, en: `${tokens[i]} to ${tokens[j]}: masked` })
                      : tr({
                          ja: `${tokens[i]} から ${tokens[j]}: 重み ${w.toFixed(3)}`,
                          en: `${tokens[i]} to ${tokens[j]}: weight ${w.toFixed(3)}`,
                        })
                  }
                  className="cursor-pointer outline-none"
                  onMouseEnter={() => focus(i, j)}
                  onMouseLeave={blur}
                  onFocus={() => focus(i, j)}
                  onBlur={blur}
                  onClick={() => onSelect(i)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onSelect(i)
                    }
                  }}
                >
                  <rect
                    x={x}
                    y={y}
                    width={cell}
                    height={cell}
                    className="fill-slate-100 stroke-white dark:fill-slate-800 dark:stroke-slate-900"
                    strokeWidth="1"
                  />
                  {masked ? (
                    <rect x={x} y={y} width={cell} height={cell} fill={`url(#${patternId})`} />
                  ) : (
                    <>
                      <rect x={x} y={y} width={cell} height={cell} fill={CELL_COLOR} fillOpacity={w} />
                      {showNumbers && w >= 0.1 && (
                        <text
                          x={x + cell / 2}
                          y={y + cell / 2 + 3.5}
                          textAnchor="middle"
                          className={`pointer-events-none text-[10px] tabular-nums ${w > 0.5 ? 'fill-white' : 'fill-slate-800 dark:fill-slate-100'}`}
                        >
                          {w.toFixed(2)}
                        </text>
                      )}
                    </>
                  )}
                </g>
              )
            }),
          )}
          {/* 選択行・ホバー行の枠 */}
          <rect
            x={LEFT}
            y={TOP + selected * cell}
            width={n * cell}
            height={cell}
            fill="none"
            strokeWidth="2"
            className="pointer-events-none stroke-indigo-600 dark:stroke-indigo-300"
          />
          {hover && hover.i !== selected && (
            <rect
              x={LEFT}
              y={TOP + hover.i * cell}
              width={n * cell}
              height={cell}
              fill="none"
              strokeWidth="1.5"
              strokeDasharray="4 3"
              className="pointer-events-none stroke-indigo-400 dark:stroke-indigo-400"
            />
          )}
        </svg>
      </div>
      <p aria-live="polite" className="mt-2 min-h-10 text-sm text-slate-600 dark:text-slate-400">
        {readout}
      </p>
      <HeatLegend causal={causal} />
    </div>
  )
}

export function HeatLegend({ causal }: { causal: boolean }) {
  const { tr } = useI18n()
  const ticks = [0, 0.25, 0.5, 0.75, 1]
  return (
    <div className="mt-1 flex flex-wrap items-end gap-x-8 gap-y-3 text-xs text-slate-600 dark:text-slate-400">
      <div>
        <div className="mb-1">{tr({ ja: '重み（濃いほど大きい）', en: 'Weight (darker = larger)' })}</div>
        <div
          className="h-3 w-48 rounded border border-slate-300 bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
          style={{ backgroundImage: `linear-gradient(to right, ${CELL_COLOR}00, ${CELL_COLOR})` }}
          aria-hidden="true"
        />
        <div className="mt-0.5 flex w-48 justify-between tabular-nums">
          {ticks.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
      </div>
      {causal && (
        <div className="flex items-center gap-2">
          <svg width="22" height="22" aria-hidden="true">
            <defs>
              <pattern id="legend-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="6" strokeWidth="2" className="stroke-slate-300 dark:stroke-slate-600" />
              </pattern>
            </defs>
            <rect width="22" height="22" className="fill-slate-100 stroke-slate-300 dark:fill-slate-800 dark:stroke-slate-700" />
            <rect width="22" height="22" fill="url(#legend-hatch)" />
          </svg>
          <span>{tr({ ja: 'マスク（スコア −∞ → 重み 0）', en: 'Masked (score −∞ → weight 0)' })}</span>
        </div>
      )}
    </div>
  )
}
