import { useI18n } from '../../i18n'
import type { PacketState, SimResult } from './simulate'

const LABEL_W = 34
const CW = 18
const RH = 17
const TOP = 18
const GROUP_GAP = 6

const FILL: Record<PacketState, string> = {
  unsent: '',
  inflight: 'fill-sky-300 dark:fill-sky-600',
  lost: 'fill-red-400 dark:fill-red-500',
  retransmit: 'fill-amber-300 dark:fill-amber-500',
  blocked: '',
  delivered: 'fill-emerald-400 dark:fill-emerald-500',
  done: '',
}

const GLYPH: Record<PacketState, string> = {
  unsent: '',
  inflight: '→',
  lost: '✕',
  retransmit: 'R',
  blocked: '⏸',
  delivered: '✓',
  done: '',
}

/** 1 つのプロトコルのタイムライン。行 = パケット、列 = tick。 */
export function Lane({
  id,
  result,
  index,
  totalTicks,
}: {
  id: string
  result: SimResult
  index: number
  totalTicks: number
}) {
  const { lang } = useI18n()
  const now = Math.min(index, result.snapshots.length - 1)
  const streams = Math.max(...result.packets.map((p) => p.stream)) + 1
  const perStream = result.packets.length / streams

  const rowY = (p: { stream: number; index: number }) =>
    TOP + (p.stream * perStream + p.index) * RH + p.stream * GROUP_GAP
  const width = LABEL_W + totalTicks * CW + 8
  const height = TOP + result.packets.length * RH + (streams - 1) * GROUP_GAP + 6

  const stateAt = (seq: number, t: number): PacketState => {
    const s = result.snapshots[Math.min(t, result.snapshots.length - 1)]
    return s.states[seq]
  }

  return (
    <div className="overflow-x-auto">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={lang === 'ja' ? 'パケットごとの状態タイムライン' : 'Per-packet state timeline'}
        className="block text-slate-700 dark:text-slate-300"
      >
        <defs>
          <pattern id={`${id}-hatch`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="5" height="5" className="fill-orange-200 dark:fill-orange-900" />
            <line x1="0" y1="0" x2="0" y2="5" strokeWidth="2.5" className="stroke-orange-600 dark:stroke-orange-400" />
          </pattern>
        </defs>
        {/* 現在の tick の列 */}
        <rect
          x={LABEL_W + now * CW}
          y={TOP - 2}
          width={CW}
          height={height - TOP}
          className="fill-indigo-100 dark:fill-indigo-950"
        />
        {Array.from({ length: totalTicks }, (_, t) => (
          <text
            key={t}
            x={LABEL_W + t * CW + CW / 2}
            y={11}
            textAnchor="middle"
            fontSize="9"
            className={t === now ? 'fill-indigo-700 font-bold dark:fill-indigo-300' : 'fill-slate-500 dark:fill-slate-400'}
          >
            {t}
          </text>
        ))}
        {result.packets.map((p) => {
          const y = rowY(p)
          return (
            <g key={p.seq}>
              <text x={LABEL_W - 6} y={y + RH / 2 + 3} textAnchor="end" fontSize="10" className="fill-current">
                {p.label}
              </text>
              <line
                x1={LABEL_W}
                x2={LABEL_W + totalTicks * CW}
                y1={y + RH - 0.5}
                y2={y + RH - 0.5}
                className="stroke-slate-200 dark:stroke-slate-800"
              />
              {Array.from({ length: now + 1 }, (_, t) => {
                const st = stateAt(p.seq, t)
                if (st === 'unsent' || st === 'done') return null
                const x = LABEL_W + t * CW
                return (
                  <g key={t}>
                    <rect
                      x={x + 1}
                      y={y + 1}
                      width={CW - 2}
                      height={RH - 3}
                      rx="2"
                      fill={st === 'blocked' ? `url(#${id}-hatch)` : undefined}
                      className={FILL[st]}
                    />
                    <text
                      x={x + CW / 2}
                      y={y + RH / 2 + 3}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      className="fill-slate-900 dark:fill-white"
                    >
                      {GLYPH[st]}
                    </text>
                  </g>
                )
              })}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
