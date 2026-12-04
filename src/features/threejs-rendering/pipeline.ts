import * as THREE from 'three'

export type V3 = [number, number, number]
export type V4 = [number, number, number, number]

export interface CameraConfig {
  position: V3
  target: V3
  /** 縦方向の視野角（度） */
  fov: number
  aspect: number
  near: number
  far: number
}

export interface ModelConfig {
  position: V3
  /** Y 軸まわりの回転（度） */
  rotationY: number
  scale: number
}

export interface PipelineConfig {
  /** モデル空間の三角形の頂点 */
  local: [V3, V3, V3]
  /** 頂点ごとの色（0〜1） */
  colors: [V3, V3, V3]
  model: ModelConfig
  camera: CameraConfig
  /** ビューポートのピクセル数 */
  width: number
  height: number
}

export const STAGE_IDS = ['local', 'world', 'view', 'clip', 'ndc', 'screen', 'raster', 'shaded'] as const
export type StageId = (typeof STAGE_IDS)[number]

export interface Fragment {
  px: number
  py: number
  rgb: V3
  /** 0（near）〜 1（far）の深度 */
  depth: number
}

export interface PipelineResult {
  local: V3[]
  world: V3[]
  view: V3[]
  clip: V4[]
  ndc: V3[]
  /** [ピクセルX, ピクセルY, 深度] */
  screen: V3[]
  fragments: Fragment[]
}

export const DEFAULT_PIPELINE: PipelineConfig = {
  local: [
    [-1, -1, 0.3],
    [1, -1, -0.3],
    [0, 1.2, 0],
  ],
  colors: [
    [1, 0.2, 0.2],
    [0.2, 0.8, 0.3],
    [0.25, 0.4, 1],
  ],
  model: { position: [0.5, 0, 0], rotationY: 35, scale: 1.2 },
  camera: { position: [0, 0.5, 4], target: [0, 0, 0], fov: 60, aspect: 1.6, near: 0.5, far: 10 },
  width: 16,
  height: 10,
}

/** 位置・Y 回転・拡大率から 4x4 のモデル行列（local → world）を作る */
export function modelMatrix(m: ModelConfig): THREE.Matrix4 {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, THREE.MathUtils.degToRad(m.rotationY), 0))
  return new THREE.Matrix4().compose(new THREE.Vector3(...m.position), q, new THREE.Vector3(m.scale, m.scale, m.scale))
}

/** カメラ設定から three.js の PerspectiveCamera を作る（行列は更新済み） */
export function perspectiveCamera(c: CameraConfig): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(c.fov, c.aspect, c.near, c.far)
  cam.position.set(...c.position)
  cam.lookAt(new THREE.Vector3(...c.target))
  cam.updateMatrixWorld()
  cam.updateProjectionMatrix()
  return cam
}

/** NDC（-1〜1、y が上）をピクセル座標（y が下）へ。ビューポート変換 */
export function ndcToScreen(x: number, y: number, width: number, height: number): [number, number] {
  return [((x + 1) / 2) * width, ((1 - y) / 2) * height]
}

export interface Projected {
  view: V3
  clip: V4
  ndc: V3
}

/** ワールド座標の点をビュー → クリップ → NDC へ変換する */
export function projectWorldPoint(world: V3, c: CameraConfig): Projected {
  const cam = perspectiveCamera(c)
  const v = new THREE.Vector3(...world).applyMatrix4(cam.matrixWorldInverse)
  const clip = new THREE.Vector4(v.x, v.y, v.z, 1).applyMatrix4(cam.projectionMatrix)
  return {
    view: [v.x, v.y, v.z],
    clip: [clip.x, clip.y, clip.z, clip.w],
    ndc: [clip.x / clip.w, clip.y / clip.w, clip.z / clip.w],
  }
}

/** 2D の辺関数（符号付き面積の 2 倍） */
function edge(ax: number, ay: number, bx: number, by: number, px: number, py: number): number {
  return (bx - ax) * (py - ay) - (by - ay) * (px - ax)
}

/** 三角形をラスタライズする。ピクセル中心が三角形内なら断片（fragment）を作る */
export function rasterize(screen: V3[], clipW: number[], colors: V3[], width: number, height: number): Fragment[] {
  const [a, b, c] = screen
  const area = edge(a[0], a[1], b[0], b[1], c[0], c[1])
  if (Math.abs(area) < 1e-9) return []
  const out: Fragment[] = []
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      const x = px + 0.5
      const y = py + 0.5
      const w0 = edge(b[0], b[1], c[0], c[1], x, y) / area
      const w1 = edge(c[0], c[1], a[0], a[1], x, y) / area
      const w2 = edge(a[0], a[1], b[0], b[1], x, y) / area
      if (w0 < 0 || w1 < 0 || w2 < 0) continue
      // 透視補正つき補間: 重みを 1/w で割って正規化する
      const p0 = w0 / clipW[0]
      const p1 = w1 / clipW[1]
      const p2 = w2 / clipW[2]
      const sum = p0 + p1 + p2
      const rgb: V3 = [0, 0, 0]
      for (let k = 0; k < 3; k++) rgb[k] = (colors[0][k] * p0 + colors[1][k] * p1 + colors[2][k] * p2) / sum
      out.push({ px, py, rgb, depth: w0 * a[2] + w1 * b[2] + w2 * c[2] })
    }
  }
  return out
}

/** 1 枚の三角形がレンダリングされるまでの各段階の座標を、実際の行列計算で求める */
export function runPipeline(cfg: PipelineConfig): PipelineResult {
  const model = modelMatrix(cfg.model)
  const cam = perspectiveCamera(cfg.camera)
  const local: V3[] = cfg.local.map((p) => [...p])
  const world: V3[] = []
  const view: V3[] = []
  const clip: V4[] = []
  const ndc: V3[] = []
  const screen: V3[] = []
  for (const p of cfg.local) {
    const w = new THREE.Vector3(...p).applyMatrix4(model)
    const v = w.clone().applyMatrix4(cam.matrixWorldInverse)
    const c = new THREE.Vector4(v.x, v.y, v.z, 1).applyMatrix4(cam.projectionMatrix)
    const n: V3 = [c.x / c.w, c.y / c.w, c.z / c.w]
    const [sx, sy] = ndcToScreen(n[0], n[1], cfg.width, cfg.height)
    world.push([w.x, w.y, w.z])
    view.push([v.x, v.y, v.z])
    clip.push([c.x, c.y, c.z, c.w])
    ndc.push(n)
    screen.push([sx, sy, n[2] * 0.5 + 0.5])
  }
  const fragments = rasterize(
    screen,
    clip.map((c) => c[3]),
    cfg.colors,
    cfg.width,
    cfg.height,
  )
  return { local, world, view, clip, ndc, screen, fragments }
}
