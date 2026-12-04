import type { Localized } from '../i18n'
import { useI18n } from '../i18n'

/**
 * プロトコルのやり取りを描くシーケンス図。
 * DNS / TLS / OAuth / パスキーなど「誰が誰に何を送るか」を順に見せるページで共通に使う。
 */
export interface SequenceActor {
  id: string
  label: Localized
  /** 例: '#4f46e5'。省略時はインディゴ */
  color?: string
}

export interface SequenceMessage {
  from: string
  to: string
  label: Localized
  /** 矢印の下に小さく出す補足（送るデータの中身など） */
  detail?: Localized
  /** 応答など、破線で描きたいとき */
  dashed?: boolean
  /** 同じアクター内の処理（自己矢印）として描く */
  self?: boolean
  /** 区切り見出し（例: 「TLS ハンドシェイク」）。そのメッセージの直前に帯を描く */
  phase?: Localized
}

const ACTOR_W = 150
const ROW_H = 56
const TOP = 56
const PHASE_H = 26

export function SequenceDiagram({
  actors,
  messages,
  current,
  onSelect,
}: {
  actors: SequenceActor[]
  messages: SequenceMessage[]
  /** 現在のステップ（0始まり）。これより後のメッセージは薄く描く */
  current: number
  onSelect?: (index: number) => void
}) {
  const { tr } = useI18n()
  const xOf = (id: string) => {
    const i = actors.findIndex((a) => a.id === id)
    return ACTOR_W / 2 + i * ACTOR_W
  }

  // 各行の y 座標（フェーズ帯のぶんずらす）
  const rows: { y: number; phaseY?: number }[] = []
  let y = TOP
  for (const m of messages) {
    let phaseY: number | undefined
    if (m.phase) {
      phaseY = y
      y += PHASE_H
    }
    y += ROW_H
    rows.push({ y, phaseY })
  }
  const width = actors.length * ACTOR_W
  const height = y + 32

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        className="mx-auto block font-sans"
        role="img"
        aria-label="sequence diagram"
      >
        <defs>
          {/* marker は参照元の currentColor を継承しないので、通常用と強調用を分けて持つ */}
          <marker id="seq-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className="fill-slate-700 dark:fill-slate-300" />
          </marker>
          <marker id="seq-arrow-active" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="#f59e0b" />
          </marker>
        </defs>

        {actors.map((a) => {
          const x = xOf(a.id)
          const color = a.color ?? '#4f46e5'
          return (
            <g key={a.id}>
              <line x1={x} y1={TOP - 8} x2={x} y2={height - 8} stroke={color} strokeOpacity={0.35} strokeDasharray="4 4" />
              <rect x={x - 62} y={8} width={124} height={34} rx={8} fill={color} />
              <text x={x} y={30} textAnchor="middle" fontSize={13} fontWeight={600} fill="#fff">
                {tr(a.label)}
              </text>
            </g>
          )
        })}

        {messages.map((m, i) => {
          const { y: rowY, phaseY } = rows[i]
          const active = i === current
          const visible = i <= current
          const x1 = xOf(m.from)
          const x2 = xOf(m.to)
          const lineY = rowY - 18
          const opacity = visible ? 1 : 0.15
          const color = active ? '#f59e0b' : undefined
          const midX = m.self ? x1 + 50 : (x1 + x2) / 2
          return (
            <g
              key={i}
              opacity={opacity}
              className={onSelect ? 'cursor-pointer' : undefined}
              onClick={onSelect ? () => onSelect(i) : undefined}
              style={{ color }}
            >
              {phaseY !== undefined && m.phase && (
                <g opacity={1}>
                  <rect x={4} y={phaseY + 2} width={width - 8} height={PHASE_H - 6} rx={4} fill="#6366f1" fillOpacity={0.1} />
                  <text x={12} y={phaseY + 17} fontSize={11} fontWeight={600} fill="#6366f1">
                    {tr(m.phase)}
                  </text>
                </g>
              )}
              {m.self ? (
                <path
                  d={`M${x1},${lineY - 10} h40 v20 h-38`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={active ? 2.5 : 1.5}
                  markerEnd={active ? 'url(#seq-arrow-active)' : 'url(#seq-arrow)'}
                />
              ) : (
                <line
                  x1={x1}
                  y1={lineY}
                  x2={x2}
                  y2={lineY}
                  stroke="currentColor"
                  strokeWidth={active ? 2.5 : 1.5}
                  strokeDasharray={m.dashed ? '6 4' : undefined}
                  markerEnd={active ? 'url(#seq-arrow-active)' : 'url(#seq-arrow)'}
                />
              )}
              <text
                x={midX}
                y={lineY - 6}
                textAnchor={m.self ? 'start' : 'middle'}
                fontSize={12}
                fontWeight={active ? 700 : 500}
                fill="currentColor"
                className={active ? '' : 'fill-slate-700 dark:fill-slate-200'}
              >
                {i + 1}. {tr(m.label)}
              </text>
              {m.detail && (
                <text
                  x={midX}
                  y={lineY + 16}
                  textAnchor={m.self ? 'start' : 'middle'}
                  fontSize={10.5}
                  className="fill-slate-500 dark:fill-slate-400"
                >
                  {tr(m.detail)}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
