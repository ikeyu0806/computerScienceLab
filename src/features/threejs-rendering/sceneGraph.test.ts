import { describe, expect, it } from 'vitest'
import { localToWorld, matrixRows } from './sceneGraph'

describe('localToWorld', () => {
  it('変換なしならローカル = ワールド', () => {
    expect(localToWorld({ position: [0, 0, 0], rotationY: 0, scale: 1 }, [1, 2, 3])).toEqual([1, 2, 3])
  })

  it('親の移動が加わる', () => {
    expect(localToWorld({ position: [2, 0, 0], rotationY: 0, scale: 1 }, [1, 0, 0])).toEqual([3, 0, 0])
  })

  it('親を Y 軸まわりに 90° 回すと、子の +x は -z を向く', () => {
    const w = localToWorld({ position: [2, 0, 0], rotationY: 90, scale: 1 }, [1, 0, 0])
    expect(w[0]).toBeCloseTo(2, 6)
    expect(w[1]).toBeCloseTo(0, 6)
    expect(w[2]).toBeCloseTo(-1, 6)
  })

  it('親の拡大率は子の位置にも効く（スケール → 回転 → 移動の順）', () => {
    const w = localToWorld({ position: [1, 0, 0], rotationY: 0, scale: 2 }, [1, 1, 0])
    expect(w).toEqual([3, 2, 0])
  })

  it('行列の最右列が親の位置', () => {
    const m = matrixRows({ position: [1, 2, 3], rotationY: 0, scale: 1 })
    expect([m[0][3], m[1][3], m[2][3]]).toEqual([1, 2, 3])
  })
})
