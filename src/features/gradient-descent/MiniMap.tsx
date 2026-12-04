import { useEffect, useRef } from 'react'
import { makeHeightFn, type Objective, type Point2 } from './objectives'
import type { OptimizerId, TrajectoryPoint } from './optimizers'
import { OPTIMIZER_COLORS, contourShade, surfaceRgb } from './palette'

const PX = 240

/** 真上から見た等高線図。クリックで開始点を選ぶ */
export default function MiniMap({
  obj,
  paths,
  index,
  start,
  onPick,
  label,
}: {
  obj: Objective
  paths: { id: OptimizerId; path: TrajectoryPoint[] }[]
  index: number
  start: Point2
  onPick: (p: Point2) => void
  label: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { xMin, xMax, yMin, yMax } = obj.domain
  const toPx = (x: number, y: number): [number, number] => [
    ((x - xMin) / (xMax - xMin)) * PX,
    (1 - (y - yMin) / (yMax - yMin)) * PX,
  ]

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const height = makeHeightFn(obj)
    const img = ctx.createImageData(PX, PX)
    for (let py = 0; py < PX; py++) {
      for (let px = 0; px < PX; px++) {
        const x = xMin + ((xMax - xMin) * (px + 0.5)) / PX
        const y = yMax - ((yMax - yMin) * (py + 0.5)) / PX
        const t = Math.min(1, height(obj.f(x, y)))
        const [r, g, b] = surfaceRgb(t)
        const s = contourShade(t)
        const k = (py * PX + px) * 4
        img.data[k] = r * s
        img.data[k + 1] = g * s
        img.data[k + 2] = b * s
        img.data[k + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)

    for (const m of obj.minima) {
      const [mx, my] = toPx(m.x, m.y)
      ctx.strokeStyle = '#facc15'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(mx, my, 5, 0, Math.PI * 2)
      ctx.stroke()
    }
    for (const { id, path } of paths) {
      ctx.strokeStyle = OPTIMIZER_COLORS[id]
      ctx.lineWidth = 2
      ctx.beginPath()
      for (let i = 0; i <= Math.min(index, path.length - 1); i++) {
        const [px, py] = toPx(path[i].x, path[i].y)
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.stroke()
      const cur = path[Math.min(index, path.length - 1)]
      const [cx, cy] = toPx(cur.x, cur.y)
      ctx.fillStyle = OPTIMIZER_COLORS[id]
      ctx.beginPath()
      ctx.arc(cx, cy, 4, 0, Math.PI * 2)
      ctx.fill()
    }
    const [sx, sy] = toPx(start.x, start.y)
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(sx - 7, sy)
    ctx.lineTo(sx + 7, sy)
    ctx.moveTo(sx, sy - 7)
    ctx.lineTo(sx, sy + 7)
    ctx.stroke()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [obj, paths, index, start])

  return (
    <canvas
      ref={ref}
      width={PX}
      height={PX}
      role="img"
      aria-label={label}
      className="aspect-square w-full max-w-60 cursor-crosshair rounded-md border border-slate-300 dark:border-slate-700"
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        const u = (e.clientX - rect.left) / rect.width
        const v = (e.clientY - rect.top) / rect.height
        onPick({ x: xMin + u * (xMax - xMin), y: yMax - v * (yMax - yMin) })
      }}
    />
  )
}
