import * as THREE from 'three'
import type { V3 } from './pipeline'

export interface ParentTransform {
  position: V3
  /** Y 軸まわりの回転（度） */
  rotationY: number
  scale: number
}

/** 親の行列（親のローカル → ワールド） */
export function parentMatrix(p: ParentTransform): THREE.Matrix4 {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, THREE.MathUtils.degToRad(p.rotationY), 0))
  return new THREE.Matrix4().compose(new THREE.Vector3(...p.position), q, new THREE.Vector3(p.scale, p.scale, p.scale))
}

/** 子のローカル座標を、親の変換を適用してワールド座標へ。world = parentMatrix × local */
export function localToWorld(parent: ParentTransform, local: V3): V3 {
  const v = new THREE.Vector3(...local).applyMatrix4(parentMatrix(parent))
  return [v.x, v.y, v.z]
}

/** 行列を three.js の行優先の並び（4x4 = 16 要素）で返す（表示用） */
export function matrixRows(p: ParentTransform): number[][] {
  const e = parentMatrix(p).elements // 列優先
  return [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => e[c * 4 + r]))
}
