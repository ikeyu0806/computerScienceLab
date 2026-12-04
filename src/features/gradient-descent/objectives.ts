export interface Point2 {
  x: number
  y: number
}

export type ObjectiveId = 'bowl' | 'rosenbrock' | 'saddle' | 'himmelblau'

export interface Objective {
  id: ObjectiveId
  f: (x: number, y: number) => number
  /** 解析的な勾配 [∂f/∂x, ∂f/∂y] */
  grad: (x: number, y: number) => [number, number]
  domain: { xMin: number; xMax: number; yMin: number; yMax: number }
  /** 領域内での最小値（損失から引いて「最小までの距離」を描くために使う） */
  minValue: number
  minima: Point2[]
  defaultStart: Point2
  defaultLr: number
  /** 表示用の高さ変換 log1p((f - fmin)/s) の s */
  heightScale: number
}

export const OBJECTIVES: Record<ObjectiveId, Objective> = {
  bowl: {
    id: 'bowl',
    f: (x, y) => 0.5 * (x * x + 4 * y * y),
    grad: (x, y) => [x, 4 * y],
    domain: { xMin: -4, xMax: 4, yMin: -4, yMax: 4 },
    minValue: 0,
    minima: [{ x: 0, y: 0 }],
    defaultStart: { x: -3.2, y: 2.4 },
    defaultLr: 0.1,
    heightScale: 8,
  },
  rosenbrock: {
    id: 'rosenbrock',
    f: (x, y) => (1 - x) ** 2 + 10 * (y - x * x) ** 2,
    grad: (x, y) => [-2 * (1 - x) - 40 * x * (y - x * x), 20 * (y - x * x)],
    domain: { xMin: -2, xMax: 2, yMin: -1, yMax: 3 },
    minValue: 0,
    minima: [{ x: 1, y: 1 }],
    defaultStart: { x: -1.5, y: 2 },
    defaultLr: 0.01,
    heightScale: 20,
  },
  saddle: {
    id: 'saddle',
    f: (x, y) => x * x - y * y + 0.1 * y ** 4,
    grad: (x, y) => [2 * x, -2 * y + 0.4 * y ** 3],
    domain: { xMin: -4, xMax: 4, yMin: -4, yMax: 4 },
    minValue: -2.5,
    minima: [
      { x: 0, y: Math.sqrt(5) },
      { x: 0, y: -Math.sqrt(5) },
    ],
    defaultStart: { x: 3, y: 0.01 },
    defaultLr: 0.1,
    heightScale: 8,
  },
  himmelblau: {
    id: 'himmelblau',
    f: (x, y) => (x * x + y - 11) ** 2 + (x + y * y - 7) ** 2,
    grad: (x, y) => [
      4 * x * (x * x + y - 11) + 2 * (x + y * y - 7),
      2 * (x * x + y - 11) + 4 * y * (x + y * y - 7),
    ],
    domain: { xMin: -5, xMax: 5, yMin: -5, yMax: 5 },
    minValue: 0,
    minima: [
      { x: 3, y: 2 },
      { x: -2.805118, y: 3.131312 },
      { x: -3.779310, y: -3.283186 },
      { x: 3.584428, y: -1.848126 },
    ],
    defaultStart: { x: 0.5, y: -0.5 },
    defaultLr: 0.01,
    heightScale: 60,
  },
}

export const OBJECTIVE_IDS: ObjectiveId[] = ['bowl', 'rosenbrock', 'saddle', 'himmelblau']

/** 表示用に 0..1 へ正規化した高さ。log で圧縮して急な壁でも谷底が見えるようにする */
export function makeHeightFn(obj: Objective): (value: number) => number {
  const { xMin, xMax, yMin, yMax } = obj.domain
  let top = 0
  const n = 40
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= n; j++) {
      const v = obj.f(xMin + ((xMax - xMin) * i) / n, yMin + ((yMax - yMin) * j) / n)
      top = Math.max(top, v - obj.minValue)
    }
  }
  const denom = Math.log1p(top / obj.heightScale)
  return (value) => {
    const d = Math.max(0, value - obj.minValue)
    return Math.min(1.4, Math.log1p(d / obj.heightScale) / denom)
  }
}
