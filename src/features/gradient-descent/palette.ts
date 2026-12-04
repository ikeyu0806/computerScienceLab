import type { OptimizerId } from './optimizers'

export const OPTIMIZER_COLORS: Record<OptimizerId, string> = {
  sgd: '#ef4444',
  momentum: '#f59e0b',
  nesterov: '#22c55e',
  rmsprop: '#ec4899',
  adam: '#38bdf8',
}

/** 色だけに頼らないため、グラフでは線種も変える */
export const OPTIMIZER_DASH: Record<OptimizerId, string | undefined> = {
  sgd: undefined,
  momentum: '6 3',
  nesterov: '2 3',
  rmsprop: '10 3 2 3',
  adam: '1 4',
}

export const OPTIMIZER_LABELS: Record<OptimizerId, string> = {
  sgd: 'SGD',
  momentum: 'Momentum',
  nesterov: 'Nesterov',
  rmsprop: 'RMSProp',
  adam: 'Adam',
}

const STOPS: [number, [number, number, number]][] = [
  [0, [0x3b, 0x4a, 0x6b]],
  [0.5, [0x7c, 0x8f, 0xb5]],
  [1, [0xdb, 0xe4, 0xf3]],
]

/** 高さ t(0..1) をスレート系のグラデーションにする。ライト/ダークどちらの背景でも軌跡の色が浮くよう彩度を抑えている */
export function surfaceRgb(t: number): [number, number, number] {
  const c = Math.max(0, Math.min(1, t))
  for (let i = 1; i < STOPS.length; i++) {
    const [t1, c1] = STOPS[i]
    const [t0, c0] = STOPS[i - 1]
    if (c <= t1) {
      const k = (c - t0) / (t1 - t0)
      return [c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k]
    }
  }
  return STOPS[STOPS.length - 1][1]
}

/** 等高線らしく見せるため、一定の高さごとに暗い帯を入れる */
export function contourShade(t: number, bands = 14): number {
  const f = (t * bands) % 1
  return f < 0.09 ? 0.72 : 1
}
