import { describe, expect, it } from 'vitest'
import { OBJECTIVES } from './objectives'
import { OPTIMIZER_IDS, runOptimizer } from './optimizers'

describe('optimizers on the convex bowl', () => {
  const bowl = OBJECTIVES.bowl
  for (const id of OPTIMIZER_IDS) {
    it(`${id} converges near the minimum`, () => {
      const path = runOptimizer(id, bowl, { x: -3, y: 2 }, 0.05, 600)
      const end = path[path.length - 1]
      expect(Math.hypot(end.x, end.y)).toBeLessThan(0.2)
      expect(end.loss).toBeLessThan(path[0].loss * 0.01)
    })
  }

  it('adam steps are bounded by roughly the learning rate', () => {
    const lr = 0.05
    const path = runOptimizer('adam', bowl, { x: -3, y: 2 }, lr, 200)
    // 最初の 1 歩は偏りの補正により各座標ちょうど lr
    expect(Math.abs(path[1].x - path[0].x)).toBeCloseTo(lr, 6)
    for (let i = 1; i < path.length; i++) {
      expect(Math.abs(path[i].x - path[i - 1].x)).toBeLessThanOrEqual(lr * 3.2)
      expect(Math.abs(path[i].y - path[i - 1].y)).toBeLessThanOrEqual(lr * 3.2)
    }
  })

  it('keeps coordinates finite even when diverging', () => {
    const path = runOptimizer('sgd', OBJECTIVES.himmelblau, { x: 4, y: 4 }, 1, 100)
    expect(path.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true)
  })

  it('analytic gradients match numeric ones', () => {
    for (const obj of Object.values(OBJECTIVES)) {
      const [x, y, h] = [0.7, -1.1, 1e-5]
      const [gx, gy] = obj.grad(x, y)
      const nx = (obj.f(x + h, y) - obj.f(x - h, y)) / (2 * h)
      const ny = (obj.f(x, y + h) - obj.f(x, y - h)) / (2 * h)
      expect(gx).toBeCloseTo(nx, 3)
      expect(gy).toBeCloseTo(ny, 3)
    }
  })
})
