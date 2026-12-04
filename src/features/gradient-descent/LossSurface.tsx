import { useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { Line, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { makeHeightFn, type Objective } from './objectives'
import type { OptimizerId, TrajectoryPoint } from './optimizers'
import { OPTIMIZER_COLORS } from './palette'
import { contourShade, surfaceRgb } from './palette'

const SIZE = 4
const HEIGHT = 3
const RES = 110

export type Vec3 = [number, number, number]

/** 目的関数の (x, y, f) を three.js のワールド座標へ。y が上 */
export function makeMapper(obj: Objective) {
  const { xMin, xMax, yMin, yMax } = obj.domain
  const cx = (xMin + xMax) / 2
  const cy = (yMin + yMax) / 2
  const hx = (xMax - xMin) / 2
  const hy = (yMax - yMin) / 2
  const height = makeHeightFn(obj)
  const clamp = (v: number) => Math.max(-SIZE * 1.6, Math.min(SIZE * 1.6, v))
  return (x: number, y: number, f: number): Vec3 => [
    clamp(((x - cx) / hx) * SIZE),
    height(f) * HEIGHT,
    clamp((-(y - cy) / hy) * SIZE),
  ]
}

function buildGeometry(obj: Objective): THREE.BufferGeometry {
  const { xMin, xMax, yMin, yMax } = obj.domain
  const map = makeMapper(obj)
  const height = makeHeightFn(obj)
  const positions = new Float32Array((RES + 1) * (RES + 1) * 3)
  const colors = new Float32Array((RES + 1) * (RES + 1) * 3)
  for (let j = 0; j <= RES; j++) {
    for (let i = 0; i <= RES; i++) {
      const x = xMin + ((xMax - xMin) * i) / RES
      const y = yMin + ((yMax - yMin) * j) / RES
      const f = obj.f(x, y)
      const p = map(x, y, f)
      const k = (j * (RES + 1) + i) * 3
      positions[k] = p[0]
      positions[k + 1] = p[1]
      positions[k + 2] = p[2]
      const t = Math.min(1, height(f))
      const [r, g, b] = surfaceRgb(t)
      const s = contourShade(t) / 255
      colors[k] = r * s
      colors[k + 1] = g * s
      colors[k + 2] = b * s
    }
  }
  const indices: number[] = []
  for (let j = 0; j < RES; j++) {
    for (let i = 0; i < RES; i++) {
      const a = j * (RES + 1) + i
      const b = a + 1
      const c = a + RES + 1
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function Surface({ obj }: { obj: Objective }) {
  const geometry = useMemo(() => buildGeometry(obj), [obj])
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.85} metalness={0} />
    </mesh>
  )
}

function Trajectory({
  obj,
  id,
  path,
  index,
}: {
  obj: Objective
  id: OptimizerId
  path: TrajectoryPoint[]
  index: number
}) {
  const color = OPTIMIZER_COLORS[id]
  const all = useMemo(() => {
    const map = makeMapper(obj)
    return path.map((p): Vec3 => {
      const v = map(p.x, p.y, p.loss)
      return [v[0], v[1] + 0.06, v[2]]
    })
  }, [obj, path])
  const done = all.slice(0, index + 1)
  const ball = all[Math.min(index, all.length - 1)]
  return (
    <group>
      <Line points={all} color={color} lineWidth={1} transparent opacity={0.3} />
      {done.length >= 2 && <Line points={done} color={color} lineWidth={3} />}
      <mesh position={ball}>
        <sphereGeometry args={[0.13, 20, 20]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5} />
      </mesh>
    </group>
  )
}

function Minima({ obj }: { obj: Objective }) {
  const points = useMemo(() => {
    const map = makeMapper(obj)
    return obj.minima.map((m): Vec3 => {
      const v = map(m.x, m.y, obj.f(m.x, m.y))
      return [v[0], v[1] + 0.02, v[2]]
    })
  }, [obj])
  return (
    <>
      {points.map((p, i) => (
        <mesh key={i} position={p} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.14, 0.22, 24]} />
          <meshBasicMaterial color="#facc15" side={THREE.DoubleSide} />
        </mesh>
      ))}
    </>
  )
}

export default function LossSurface({
  obj,
  paths,
  index,
}: {
  obj: Objective
  paths: { id: OptimizerId; path: TrajectoryPoint[] }[]
  index: number
}) {
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [6.5, 6, 7.5], fov: 45 }}>
      <ambientLight intensity={1.1} />
      <directionalLight position={[5, 10, 4]} intensity={1.6} />
      <directionalLight position={[-6, 4, -5]} intensity={0.5} />
      <Surface obj={obj} />
      <Minima obj={obj} />
      {paths.map(({ id, path }) => (
        <Trajectory key={id} obj={obj} id={id} path={path} index={index} />
      ))}
      <OrbitControls enableDamping makeDefault maxPolarAngle={Math.PI * 0.49} />
    </Canvas>
  )
}
