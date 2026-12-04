import { useI18n } from '../../i18n'
import { CELL_COLOR, truncate } from './shading'

interface Props {
  tokens: string[]
  weights: number[]
  query: number
  causal: boolean
}

const TW = 62
const GAP = 8
const ARC_TOP = 12
const STRIP_H = 30

/** 1 つのクエリトークンから各キートークンへの重みを、線の太さで描く */
export default function TokenArcs({ tokens, weights, query, causal }: Props) {
  const { tr } = useI18n()
  const n = tokens.length
  const width = n * (TW + GAP) + GAP
  const maxH = 130
  const stripY = ARC_TOP + maxH
  const cx = (j: number) => GAP + j * (TW + GAP) + TW / 2

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${stripY + STRIP_H + 30}`}
        style={{ minWidth: Math.min(width, 520) }}
        className="mx-auto block w-full max-w-[1000px]"
        role="img"
        aria-label={tr({
          ja: `トークン「${tokens[query]}」が各トークンに向ける重み`,
          en: `Attention from token “${tokens[query]}” to each token`,
        })}
      >
        {weights.map((w, j) => {
          if (j === query || w < 0.004) return null
          const d = Math.abs(j - query)
          const h = Math.min(maxH, 22 + d * 16)
          const x1 = cx(query)
          const x2 = cx(j)
          return (
            <path
              key={j}
              d={`M ${x1} ${stripY} Q ${(x1 + x2) / 2} ${stripY - h * 2} ${x2} ${stripY}`}
              fill="none"
              stroke={CELL_COLOR}
              strokeLinecap="round"
              strokeWidth={1 + w * 9}
              strokeOpacity={0.35 + 0.65 * w}
            >
              <title>{`${tokens[query]} → ${tokens[j]}: ${w.toFixed(3)}`}</title>
            </path>
          )
        })}
        {tokens.map((t, j) => {
          const w = weights[j]
          const masked = causal && j > query
          const x = GAP + j * (TW + GAP)
          return (
            <g key={j}>
              <rect
                x={x}
                y={stripY}
                width={TW}
                height={STRIP_H}
                rx="6"
                className={`fill-slate-100 dark:fill-slate-800 ${
                  j === query ? 'stroke-indigo-600 dark:stroke-indigo-300' : 'stroke-slate-300 dark:stroke-slate-600'
                }`}
                strokeWidth={j === query ? 2.5 : 1}
                strokeDasharray={masked ? '4 3' : undefined}
              />
              {!masked && <rect x={x} y={stripY} width={TW} height={STRIP_H} rx="6" fill={CELL_COLOR} fillOpacity={w * 0.85} />}
              <text
                x={x + TW / 2}
                y={stripY + STRIP_H / 2 + 4}
                textAnchor="middle"
                className={`text-[12px] ${w > 0.55 && !masked ? 'fill-white' : 'fill-slate-800 dark:fill-slate-100'}`}
              >
                <title>{t}</title>
                {truncate(t, 7)}
              </text>
              <text
                x={x + TW / 2}
                y={stripY + STRIP_H + 16}
                textAnchor="middle"
                className="fill-slate-600 text-[11px] tabular-nums dark:fill-slate-400"
              >
                {masked ? '−∞→0' : w.toFixed(2)}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
