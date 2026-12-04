import { useEffect, useRef } from 'react'
import { predict, type Network } from './mlp'
import type { Dataset } from './datasets'

const GRID = 60
const PX = 360
const RANGE = 1.2

export const CLASS0_RGB: [number, number, number] = [37, 99, 235]
export const CLASS1_RGB: [number, number, number] = [234, 88, 12]
const NEUTRAL: [number, number, number] = [226, 232, 240]

const toPx = (v: number): number => ((v + RANGE) / (2 * RANGE)) * PX

/** 決定境界のヒートマップ。クラス 1 は橙の丸、クラス 0 は青のひし形で重ねる */
export default function Heatmap({ net, data, label }: { net: Network | null; data: Dataset; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.clearRect(0, 0, PX, PX)
    if (net) {
      const small = document.createElement('canvas')
      small.width = GRID
      small.height = GRID
      const sctx = small.getContext('2d')
      if (!sctx) return
      const img = sctx.createImageData(GRID, GRID)
      for (let j = 0; j < GRID; j++) {
        for (let i = 0; i < GRID; i++) {
          const x = -RANGE + ((2 * RANGE) * (i + 0.5)) / GRID
          const y = RANGE - ((2 * RANGE) * (j + 0.5)) / GRID
          const p = predict(net, [x, y])
          const target = p >= 0.5 ? CLASS1_RGB : CLASS0_RGB
          const s = Math.min(1, Math.abs(p - 0.5) * 2) * 0.85
          const k = (j * GRID + i) * 4
          img.data[k] = NEUTRAL[0] * (1 - s) + target[0] * s
          img.data[k + 1] = NEUTRAL[1] * (1 - s) + target[1] * s
          img.data[k + 2] = NEUTRAL[2] * (1 - s) + target[2] * s
          img.data[k + 3] = 255
        }
      }
      sctx.putImageData(img, 0, 0)
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(small, 0, 0, PX, PX)
    }
    ctx.lineWidth = 1.5
    ctx.strokeStyle = '#ffffff'
    for (let n = 0; n < data.xs.length; n++) {
      const cx = toPx(data.xs[n][0])
      const cy = PX - toPx(data.xs[n][1])
      ctx.beginPath()
      if (data.ys[n] === 1) {
        ctx.fillStyle = '#9a3412'
        ctx.arc(cx, cy, 4.5, 0, Math.PI * 2)
      } else {
        ctx.fillStyle = '#1e3a8a'
        ctx.moveTo(cx, cy - 5.5)
        ctx.lineTo(cx + 5.5, cy)
        ctx.lineTo(cx, cy + 5.5)
        ctx.lineTo(cx - 5.5, cy)
        ctx.closePath()
      }
      ctx.fill()
      ctx.stroke()
    }
  }, [net, data])

  return (
    <canvas
      ref={ref}
      width={PX}
      height={PX}
      role="img"
      aria-label={label}
      className="aspect-square w-full max-w-sm rounded-md border border-slate-300 dark:border-slate-700"
    />
  )
}
