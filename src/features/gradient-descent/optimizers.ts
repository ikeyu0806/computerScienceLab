import type { Objective, Point2 } from './objectives'

export type OptimizerId = 'sgd' | 'momentum' | 'nesterov' | 'rmsprop' | 'adam'

export const OPTIMIZER_IDS: OptimizerId[] = ['sgd', 'momentum', 'nesterov', 'rmsprop', 'adam']

export interface Hyperparams {
  /** Momentum / Nesterov の β */
  beta: number
  /** RMSProp の減衰率 ρ */
  rho: number
  beta1: number
  beta2: number
  eps: number
}

export const DEFAULT_HYPERPARAMS: Hyperparams = {
  beta: 0.9,
  rho: 0.9,
  beta1: 0.9,
  beta2: 0.999,
  eps: 1e-8,
}

export interface TrajectoryPoint extends Point2 {
  loss: number
}

/** 発散しても描画が壊れないよう、座標をこの範囲に収める */
const LIMIT = 1e3

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback
}

/** 開始点から `steps` 回更新した軌跡（開始点を含め steps + 1 点）を返す純粋関数 */
export function runOptimizer(
  id: OptimizerId,
  obj: Objective,
  start: Point2,
  lr: number,
  steps: number,
  hp: Hyperparams = DEFAULT_HYPERPARAMS,
): TrajectoryPoint[] {
  let x = start.x
  let y = start.y
  // Momentum / Nesterov の速度
  let vx = 0
  let vy = 0
  // RMSProp / Adam の二乗勾配の移動平均
  let sx = 0
  let sy = 0
  // Adam の一次モーメント
  let mx = 0
  let my = 0

  const out: TrajectoryPoint[] = [{ x, y, loss: obj.f(x, y) }]

  for (let t = 1; t <= steps; t++) {
    let dx = 0
    let dy = 0
    switch (id) {
      case 'sgd': {
        const [gx, gy] = obj.grad(x, y)
        dx = -lr * finiteOr(gx, 0)
        dy = -lr * finiteOr(gy, 0)
        break
      }
      case 'momentum': {
        const [gx, gy] = obj.grad(x, y)
        vx = hp.beta * vx - lr * finiteOr(gx, 0)
        vy = hp.beta * vy - lr * finiteOr(gy, 0)
        dx = vx
        dy = vy
        break
      }
      case 'nesterov': {
        // 速度で先読みした位置の勾配を使う
        const [gx, gy] = obj.grad(x + hp.beta * vx, y + hp.beta * vy)
        vx = hp.beta * vx - lr * finiteOr(gx, 0)
        vy = hp.beta * vy - lr * finiteOr(gy, 0)
        dx = vx
        dy = vy
        break
      }
      case 'rmsprop': {
        const [gx0, gy0] = obj.grad(x, y)
        const gx = finiteOr(gx0, 0)
        const gy = finiteOr(gy0, 0)
        sx = hp.rho * sx + (1 - hp.rho) * gx * gx
        sy = hp.rho * sy + (1 - hp.rho) * gy * gy
        dx = (-lr * gx) / (Math.sqrt(sx) + hp.eps)
        dy = (-lr * gy) / (Math.sqrt(sy) + hp.eps)
        break
      }
      case 'adam': {
        const [gx0, gy0] = obj.grad(x, y)
        const gx = finiteOr(gx0, 0)
        const gy = finiteOr(gy0, 0)
        mx = hp.beta1 * mx + (1 - hp.beta1) * gx
        my = hp.beta1 * my + (1 - hp.beta1) * gy
        sx = hp.beta2 * sx + (1 - hp.beta2) * gx * gx
        sy = hp.beta2 * sy + (1 - hp.beta2) * gy * gy
        const c1 = 1 - Math.pow(hp.beta1, t)
        const c2 = 1 - Math.pow(hp.beta2, t)
        dx = (-lr * (mx / c1)) / (Math.sqrt(sx / c2) + hp.eps)
        dy = (-lr * (my / c1)) / (Math.sqrt(sy / c2) + hp.eps)
        break
      }
    }
    const nx = x + dx
    const ny = y + dy
    if (Number.isFinite(nx) && Number.isFinite(ny)) {
      x = Math.max(-LIMIT, Math.min(LIMIT, nx))
      y = Math.max(-LIMIT, Math.min(LIMIT, ny))
    }
    out.push({ x, y, loss: obj.f(x, y) })
  }
  return out
}
