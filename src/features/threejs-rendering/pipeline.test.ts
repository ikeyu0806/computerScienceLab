import { describe, expect, it } from 'vitest'
import { DEFAULT_PIPELINE, ndcToScreen, projectWorldPoint, rasterize, runPipeline } from './pipeline'

const cam = DEFAULT_PIPELINE.camera

describe('projectWorldPoint', () => {
  it('カメラの注視点は NDC の中心 (0, 0) に来る', () => {
    const p = projectWorldPoint(cam.target, cam)
    expect(p.ndc[0]).toBeCloseTo(0, 6)
    expect(p.ndc[1]).toBeCloseTo(0, 6)
    expect(p.ndc[2]).toBeGreaterThan(-1)
    expect(p.ndc[2]).toBeLessThan(1)
  })

  it('far より奥の点は NDC z > 1、near より手前は z < -1', () => {
    expect(projectWorldPoint([0, 0.5, 4 - 20], cam).ndc[2]).toBeGreaterThan(1)
    expect(projectWorldPoint([0, 0.5, 4 - 0.1], cam).ndc[2]).toBeLessThan(-1)
  })

  it('near 面ちょうどで z = -1、far 面ちょうどで z = 1', () => {
    const [dx, dy, dz] = [0 - cam.position[0], 0 - cam.position[1], 0 - cam.position[2]]
    const len = Math.hypot(dx, dy, dz)
    // 視線方向に沿って、視線方向の奥行き d の点を置く（奥行き = 視線ベクトルとの内積）
    const at = (d: number): [number, number, number] => [
      cam.position[0] + (dx / len) * d,
      cam.position[1] + (dy / len) * d,
      cam.position[2] + (dz / len) * d,
    ]
    expect(projectWorldPoint(at(cam.near), cam).ndc[2]).toBeCloseTo(-1, 5)
    expect(projectWorldPoint(at(cam.far), cam).ndc[2]).toBeCloseTo(1, 5)
  })

  it('w はビュー空間の奥行き（-z）に等しい', () => {
    const p = projectWorldPoint([0, 0.5, 0], cam)
    expect(p.clip[3]).toBeCloseTo(-p.view[2], 6)
  })
})

describe('ndcToScreen', () => {
  it('NDC の四隅がビューポートの四隅に対応する（y は反転）', () => {
    expect(ndcToScreen(-1, 1, 160, 100)).toEqual([0, 0])
    expect(ndcToScreen(1, -1, 160, 100)).toEqual([160, 100])
    expect(ndcToScreen(0, 0, 160, 100)).toEqual([80, 50])
  })
})

describe('rasterize / runPipeline', () => {
  it('ピクセル中心が内側にある断片だけが作られる', () => {
    const tri: [number, number, number][] = [
      [0, 0, 0],
      [4, 0, 0],
      [0, 4, 0],
    ]
    const col: [number, number, number][] = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ]
    const frags = rasterize(tri, [1, 1, 1], col, 4, 4)
    // 直角二等辺三角形 (面積 8) の内側にある中心は 10 個 (i + j <= 3)
    expect(frags).toHaveLength(10)
    for (const f of frags) expect(f.rgb[0] + f.rgb[1] + f.rgb[2]).toBeCloseTo(1, 6)
  })

  it('デフォルトの三角形はビューポート内に断片を作り、すべて範囲内', () => {
    const r = runPipeline(DEFAULT_PIPELINE)
    expect(r.fragments.length).toBeGreaterThan(5)
    for (const f of r.fragments) {
      expect(f.px).toBeGreaterThanOrEqual(0)
      expect(f.px).toBeLessThan(DEFAULT_PIPELINE.width)
      expect(f.depth).toBeGreaterThanOrEqual(0)
      expect(f.depth).toBeLessThanOrEqual(1)
    }
  })

  it('各段階の頂点数は 3', () => {
    const r = runPipeline(DEFAULT_PIPELINE)
    for (const s of [r.local, r.world, r.view, r.clip, r.ndc, r.screen]) expect(s).toHaveLength(3)
  })
})
