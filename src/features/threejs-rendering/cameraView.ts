import * as THREE from 'three'
import type { V3 } from './pipeline'

export type Projection = 'perspective' | 'orthographic'

export interface CameraParams {
  projection: Projection
  fov: number
  near: number
  far: number
}

export const CAMERA_POS: V3 = [0, 1, 8]
export const CAMERA_ASPECT = 4 / 3

export interface Item {
  id: string
  position: V3
  radius: number
}

/** 手前から奥・左右にばらまいたオブジェクト。一部は視錐台の外 */
export const ITEMS: Item[] = [
  { id: 'A', position: [0, 0.5, 2], radius: 0.6 },
  { id: 'B', position: [2.2, 0, -1], radius: 0.6 },
  { id: 'C', position: [-2.5, 1, -4], radius: 0.6 },
  { id: 'D', position: [7, 0, 0], radius: 0.6 },
  { id: 'E', position: [0, 0, -9], radius: 0.6 },
  { id: 'F', position: [-1, 0, 6.8], radius: 0.4 },
  { id: 'G', position: [1.5, 7, -3], radius: 0.6 },
]

/** 視錐台の半高さ（ortho では fov から見かけの大きさを揃えるため、注視点付近の距離で換算） */
export function orthoHalfHeight(fov: number): number {
  return Math.tan(THREE.MathUtils.degToRad(fov / 2)) * 8
}

export type SceneCamera = (THREE.PerspectiveCamera | THREE.OrthographicCamera) & { manual?: boolean }

export function makeCamera(p: CameraParams): SceneCamera {
  let cam: SceneCamera
  if (p.projection === 'perspective') {
    cam = new THREE.PerspectiveCamera(p.fov, CAMERA_ASPECT, p.near, p.far)
  } else {
    const h = orthoHalfHeight(p.fov)
    cam = new THREE.OrthographicCamera(-h * CAMERA_ASPECT, h * CAMERA_ASPECT, h, -h, p.near, p.far)
  }
  // 画面サイズに合わせた aspect の自動更新を止める（2 つの Canvas で同じカメラを共有するため）
  cam.manual = true
  cam.position.set(...CAMERA_POS)
  cam.lookAt(0, 0, 0)
  cam.updateMatrixWorld()
  cam.updateProjectionMatrix()
  return cam
}

/** 各オブジェクトの境界球が視錐台と交わるか（three.js の frustum culling と同じ判定） */
export function visibility(p: CameraParams): Record<string, boolean> {
  const cam = makeCamera(p)
  const frustum = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
  )
  const out: Record<string, boolean> = {}
  for (const it of ITEMS) out[it.id] = frustum.intersectsSphere(new THREE.Sphere(new THREE.Vector3(...it.position), it.radius))
  return out
}
