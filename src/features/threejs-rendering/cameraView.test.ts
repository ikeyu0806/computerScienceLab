import { describe, expect, it } from 'vitest'
import { visibility, type CameraParams } from './cameraView'

const base: CameraParams = { projection: 'perspective', fov: 50, near: 0.5, far: 20 }

describe('visibility', () => {
  it('正面のオブジェクトは見え、大きく横へ外れたものは見えない', () => {
    const v = visibility(base)
    expect(v.A).toBe(true)
    expect(v.D).toBe(false)
  })

  it('far を縮めると奥のオブジェクトが消える', () => {
    expect(visibility({ ...base, far: 25 }).E).toBe(true)
    expect(visibility({ ...base, far: 12 }).E).toBe(false)
  })

  it('near を伸ばすと手前のオブジェクトが消える', () => {
    expect(visibility({ ...base, near: 0.5 }).F).toBe(true)
    expect(visibility({ ...base, near: 3 }).F).toBe(false)
  })

  it('視野角を広げると横のオブジェクトが入る', () => {
    expect(visibility({ ...base, fov: 120 }).D).toBe(true)
  })
})
