import { useLayoutEffect, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Billboard, Line, OrbitControls, Text } from '@react-three/drei'
import type { Group, Mesh } from 'three'

type V3 = [number, number, number]

/** ノードの 3D 座標。NODES と同じ並び（PC → … → サーバー） */
const POS: V3[] = [
  [-6, 0, 0.9],
  [-3.6, 0, -0.9],
  [-1.2, 0, 0.9],
  [1.2, 0.3, -0.9],
  [3.6, 0, 0.9],
  [6, 0, -0.9],
]
const DNS_POS: V3 = [-1.2, 0, 3.4]
/** 3D 内のラベルは言語に依存しない短い英字のみ（日本語の名称は画面下の凡例に出す） */
const SHORT = ['PC', 'Home router', 'ISP router', 'IXP', 'DC router', 'Server']

const COLORS = ['#6366f1', '#10b981', '#0ea5e9', '#8b5cf6', '#f97316', '#ec4899']
const DNS_COLOR = '#14b8a6'

function Mat({ color, active }: { color: string; active: boolean }) {
  return <meshStandardMaterial color={color} emissive={color} emissiveIntensity={active ? 0.7 : 0.12} roughness={0.5} metalness={0.2} />
}

function Shape({ index, active }: { index: number; active: boolean }) {
  const c = COLORS[index]
  switch (index) {
    case 0:
      return (
        <group>
          <mesh position={[0, 0.65, 0]}>
            <boxGeometry args={[1.2, 0.8, 0.1]} />
            <Mat color={c} active={active} />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <boxGeometry args={[0.2, 0.3, 0.2]} />
            <Mat color={c} active={active} />
          </mesh>
          <mesh position={[0, 0.03, 0]}>
            <boxGeometry args={[0.8, 0.06, 0.5]} />
            <Mat color={c} active={active} />
          </mesh>
        </group>
      )
    case 1:
      return (
        <group>
          <mesh position={[0, 0.15, 0]}>
            <boxGeometry args={[1.3, 0.3, 0.8]} />
            <Mat color={c} active={active} />
          </mesh>
          {[-0.45, 0.45].map((x) => (
            <mesh key={x} position={[x, 0.55, 0]} rotation={[0, 0, x * 0.3]}>
              <cylinderGeometry args={[0.03, 0.03, 0.6, 8]} />
              <Mat color={c} active={active} />
            </mesh>
          ))}
        </group>
      )
    case 2:
      return (
        <mesh position={[0, 0.3, 0]}>
          <cylinderGeometry args={[0.55, 0.55, 0.6, 24]} />
          <Mat color={c} active={active} />
        </mesh>
      )
    case 3:
      return (
        <mesh position={[0, 0.6, 0]}>
          <icosahedronGeometry args={[0.65, 0]} />
          <Mat color={c} active={active} />
        </mesh>
      )
    case 4:
      return (
        <mesh position={[0, 0.35, 0]}>
          <cylinderGeometry args={[0.6, 0.6, 0.7, 6]} />
          <Mat color={c} active={active} />
        </mesh>
      )
    default:
      return (
        <group>
          {[0.15, 0.5, 0.85].map((y) => (
            <mesh key={y} position={[0, y, 0]}>
              <boxGeometry args={[0.9, 0.28, 0.7]} />
              <Mat color={c} active={active} />
            </mesh>
          ))}
        </group>
      )
  }
}

function Label({ text, active, y }: { text: string; active: boolean; y: number }) {
  return (
    <Billboard position={[0, y, 0]}>
      <Text
        fontSize={0.3}
        color={active ? '#b45309' : '#0f172a'}
        outlineWidth={0.04}
        outlineColor="#ffffff"
        anchorX="center"
        anchorY="middle"
      >
        {text}
      </Text>
    </Billboard>
  )
}

/** 画面の縦横比に合わせてカメラを引き、全ノードが収まるようにする */
function FitCamera() {
  const { camera, size } = useThree()
  useLayoutEffect(() => {
    const aspect = size.width / size.height
    const k = Math.max(0.85, 1.75 / aspect)
    camera.position.set(0, 6.5 * k, 10 * k)
    camera.lookAt(0, 0.3, 0)
    camera.updateProjectionMatrix()
  }, [camera, size.width, size.height])
  return null
}

function Packet({ target, caption }: { target: number; caption: string }) {
  const group = useRef<Group>(null)
  const mesh = useRef<Mesh>(null)
  const progress = useRef(target)
  useFrame((state, dt) => {
    progress.current += (target - progress.current) * (1 - Math.exp(-3 * dt))
    const p = Math.min(Math.max(progress.current, 0), POS.length - 1)
    const i = Math.min(Math.floor(p), POS.length - 2)
    const f = p - i
    const a = POS[i]
    const b = POS[i + 1]
    if (group.current) {
      group.current.position.set(
        a[0] + (b[0] - a[0]) * f,
        a[1] + (b[1] - a[1]) * f + 1.0 + Math.sin(state.clock.elapsedTime * 3) * 0.06,
        a[2] + (b[2] - a[2]) * f,
      )
    }
    if (mesh.current) mesh.current.rotation.y += dt * 1.5
  })
  const start = POS[target]
  return (
    <group ref={group} position={[start[0], start[1] + 1, start[2]]}>
      <mesh ref={mesh}>
        <boxGeometry args={[0.38, 0.38, 0.38]} />
        <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={2.2} />
      </mesh>
      <pointLight color="#fbbf24" intensity={3} distance={4} />
      <Billboard position={[0, 0.4, 0]}>
        <Text fontSize={0.26} color="#92400e" outlineWidth={0.04} outlineColor="#fef3c7" anchorX="center" anchorY="bottom" textAlign="center">
          {caption}
        </Text>
      </Billboard>
    </group>
  )
}



export function PacketScene({
  nodeIndex,
  prevNodeIndex,
  packetCaption,
}: {
  nodeIndex: number
  prevNodeIndex: number
  packetCaption: string
}) {
  const lo = Math.min(nodeIndex, prevNodeIndex)
  const hi = Math.max(nodeIndex, prevNodeIndex)
  const lift = (p: V3): V3 => [p[0], p[1] + 0.3, p[2]]
  return (
    <Canvas camera={{ position: [0, 6.5, 10], fov: 45 }} dpr={[1, 2]}>
      <FitCamera />
      <ambientLight intensity={0.8} />
      <directionalLight position={[4, 8, 5]} intensity={1.4} />
      <gridHelper args={[24, 24, '#94a3b8', '#94a3b8']} position={[0, -0.01, 0]} />

      {POS.slice(0, -1).map((p, i) => {
        const on = i >= lo && i < hi
        return (
          <Line
            key={i}
            points={[lift(p), lift(POS[i + 1])]}
            color={on ? '#f59e0b' : '#64748b'}
            lineWidth={on ? 4 : 2}
          />
        )
      })}
      <Line points={[lift(POS[2]), lift(DNS_POS)]} color="#14b8a6" lineWidth={1.5} dashed dashSize={0.2} gapSize={0.15} />

      {POS.map((p, i) => (
        <group key={i} position={p} scale={i === nodeIndex ? 1.15 : 1}>
          <Shape index={i} active={i === nodeIndex} />
          <Label text={SHORT[i]} active={i === nodeIndex} y={2.4} />
        </group>
      ))}

      <group position={DNS_POS}>
        <mesh position={[0, 0.5, 0]}>
          <sphereGeometry args={[0.45, 24, 16]} />
          <Mat color={DNS_COLOR} active={false} />
        </mesh>
        <mesh position={[0, 0.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.7, 0.04, 8, 40]} />
          <Mat color={DNS_COLOR} active={false} />
        </mesh>
        <Label text="DNS resolver" active={false} y={-0.45} />
      </group>

      <Packet target={nodeIndex} caption={packetCaption} />
      <OrbitControls enablePan={false} enableZoom={false} maxPolarAngle={Math.PI / 2.1} minPolarAngle={0.4} />
    </Canvas>
  )
}
