import type { Network } from './mlp'

const W = 640
const H = 320
const PAD_X = 50
const PAD_Y = 30

/** 重みの符号を色（藍=正、赤=負）、大きさを太さで表すネットワーク図 */
export default function NetworkDiagram({ net, label }: { net: Network | null; label: string }) {
  if (!net) return null
  const L = net.sizes.length
  const xOf = (l: number) => PAD_X + (l * (W - 2 * PAD_X)) / (L - 1)
  const yOf = (l: number, i: number) => {
    const n = net.sizes[l]
    return n === 1 ? H / 2 : PAD_Y + (i * (H - 2 * PAD_Y)) / (n - 1)
  }
  let maxAbs = 1e-9
  for (const layer of net.W) for (const row of layer) for (const w of row) maxAbs = Math.max(maxAbs, Math.abs(w))

  const nodeLabel = (l: number, i: number): string => {
    if (l === 0) return i === 0 ? 'x₁' : 'x₂'
    if (l === L - 1) return 'ŷ'
    return ''
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="w-full">
      {net.W.map((layer, l) =>
        layer.map((row, j) =>
          row.map((w, i) => {
            const m = Math.abs(w) / maxAbs
            return (
              <line
                key={`${l}-${j}-${i}`}
                x1={xOf(l)}
                y1={yOf(l, i)}
                x2={xOf(l + 1)}
                y2={yOf(l + 1, j)}
                stroke={w >= 0 ? '#4f46e5' : '#e11d48'}
                strokeWidth={0.4 + 4.6 * m}
                strokeOpacity={0.25 + 0.65 * m}
                strokeLinecap="round"
              >
                <title>{`w = ${w.toFixed(3)}`}</title>
              </line>
            )
          }),
        ),
      )}
      {net.sizes.map((n, l) =>
        Array.from({ length: n }, (_, i) => (
          <g key={`${l}-${i}`}>
            <circle
              cx={xOf(l)}
              cy={yOf(l, i)}
              r={13}
              strokeWidth={2}
              className="fill-white stroke-slate-500 dark:fill-slate-900 dark:stroke-slate-400"
            />
            <text
              x={xOf(l)}
              y={yOf(l, i) + 4}
              textAnchor="middle"
              fontSize={11}
              className="fill-slate-700 dark:fill-slate-200"
            >
              {nodeLabel(l, i)}
            </text>
          </g>
        )),
      )}
    </svg>
  )
}
