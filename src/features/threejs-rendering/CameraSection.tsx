import { useLayoutEffect, useMemo, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { Billboard, OrbitControls, Text } from '@react-three/drei'
import * as THREE from 'three'
import { useI18n } from '../../i18n'
import { Panel, Select, Slider } from '../../components/ui'
import { CAMERA_POS, ITEMS, makeCamera, visibility, type Projection, type SceneCamera } from './cameraView'

const COLORS = ['#6366f1', '#10b981', '#0ea5e9', '#8b5cf6', '#f97316', '#ec4899', '#14b8a6']

function ItemMeshes({ visible, labels }: { visible: Record<string, boolean>; labels: boolean }) {
  return (
    <>
      {ITEMS.map((it, i) => (
        <group key={it.id} position={it.position}>
          <mesh>
            <sphereGeometry args={[it.radius, 24, 16]} />
            <meshStandardMaterial color={COLORS[i]} roughness={0.5} transparent opacity={visible[it.id] || !labels ? 1 : 0.3} />
          </mesh>
          {labels && (
            <Billboard position={[0, it.radius + 0.4, 0]}>
              <Text fontSize={0.45} color="#f8fafc" outlineWidth={0.04} outlineColor="#0f172a">
                {`${it.id} ${visible[it.id] ? '✓' : '✗'}`}
              </Text>
            </Billboard>
          )}
        </group>
      ))}
    </>
  )
}

function Lights() {
  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 6, 8]} intensity={2} />
    </>
  )
}

function ObserverScene({ camera, visible }: { camera: SceneCamera; visible: Record<string, boolean> }) {
  const helper = useMemo(() => new THREE.CameraHelper(camera), [camera])
  return (
    <>
      <Lights />
      <ItemMeshes visible={visible} labels />
      <primitive object={helper} />
      {/* カメラの位置を示す目印 */}
      <mesh position={CAMERA_POS}>
        <boxGeometry args={[0.5, 0.35, 0.6]} />
        <meshBasicMaterial color="#facc15" />
      </mesh>
      <Billboard position={[0, CAMERA_POS[1] + 0.8, CAMERA_POS[2] + 0.6]}>
        <Text fontSize={0.4} color="#fde047" outlineWidth={0.04} outlineColor="#0f172a">
          Camera
        </Text>
      </Billboard>
      <gridHelper args={[24, 24, '#94a3b8', '#94a3b8']} position={[0, -1.5, -4]} />
    </>
  )
}

function UseCamera({ camera }: { camera: SceneCamera }) {
  const set = useThree((s) => s.set)
  const invalidate = useThree((s) => s.invalidate)
  useLayoutEffect(() => {
    set({ camera })
    invalidate()
  }, [camera, set, invalidate])
  return null
}

export default function CameraSection() {
  const { tr } = useI18n()
  const [projection, setProjection] = useState<Projection>('perspective')
  const [fov, setFov] = useState(50)
  const [near, setNear] = useState(0.5)
  const [far, setFar] = useState(20)
  const camera = useMemo(() => makeCamera({ projection, fov, near, far }), [projection, fov, near, far])
  const visible = useMemo(() => visibility({ projection, fov, near, far }), [projection, fov, near, far])

  return (
    <Panel title={tr({ ja: 'C. カメラと投影: 視錐台の外は描かれない', en: 'C. Camera & projection: nothing outside the frustum is drawn' })}>
      <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
        {tr({
          ja: '左は「外から見た」シーンで、黄色い枠線がカメラの視錐台（見える範囲）です。右がそのカメラが実際に描く画像です。✓ は範囲内、✗ は範囲外（クリッピング／カリングで描かれない）を表します。',
          en: 'Left is an outside observer’s view; the wireframe is the camera’s frustum (the visible volume). Right is what that camera actually renders. ✓ means inside, ✗ means outside (clipped or culled, not drawn).',
        })}
      </p>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Select<Projection>
          label={tr({ ja: '投影', en: 'Projection' })}
          value={projection}
          onChange={setProjection}
          options={[
            { value: 'perspective', label: tr({ ja: '透視投影 (Perspective)', en: 'Perspective' }) },
            { value: 'orthographic', label: tr({ ja: '平行投影 (Orthographic)', en: 'Orthographic' }) },
          ]}
        />
        <Slider label="fov" value={fov} min={20} max={120} step={1} onChange={setFov} format={(v) => `${v}°`} />
        <Slider label="near" value={near} min={0.1} max={8} step={0.1} onChange={setNear} format={(v) => v.toFixed(1)} />
        <Slider label="far" value={far} min={4} max={30} step={0.5} onChange={setFar} format={(v) => v.toFixed(1)} />
      </div>
      {projection === 'orthographic' && (
        <p className="mb-3 text-xs text-slate-500">
          {tr({
            ja: '平行投影では視錐台は直方体になり、遠くのものも小さくなりません。fov は表示範囲の大きさの目安として使っています。',
            en: 'Orthographic frustums are boxes: distant objects do not shrink. Here fov only sets the size of the visible box.',
          })}
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <figure className="min-w-0">
          <div className="aspect-[4/3] w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
            <Canvas frameloop="demand" camera={{ position: [14, 9, 14], fov: 45, far: 200 }}>
              <ObserverScene camera={camera} visible={visible} />
              <OrbitControls enablePan={false} target={[0, 0, 0]} />
            </Canvas>
          </div>
          <figcaption className="mt-1 text-xs text-slate-500">{tr({ ja: '観察者の視点（ドラッグで回転）', en: 'Observer view (drag to orbit)' })}</figcaption>
        </figure>
        <figure className="min-w-0">
          <div className="aspect-[4/3] w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
            <Canvas frameloop="demand">
              <UseCamera camera={camera} />
              <Lights />
              <ItemMeshes visible={visible} labels={false} />
            </Canvas>
          </div>
          <figcaption className="mt-1 text-xs text-slate-500">{tr({ ja: 'カメラが描く画像', en: 'What the camera renders' })}</figcaption>
        </figure>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label={tr({ ja: '各オブジェクトの可視状態', en: 'Visibility of each object' })}>
        {ITEMS.map((it) => (
          <li key={it.id} className="tabular-nums">
            <span className="font-mono font-semibold">{it.id}</span>{' '}
            {visible[it.id] ? tr({ ja: '✓ 範囲内', en: '✓ inside' }) : tr({ ja: '✗ 範囲外', en: '✗ outside' })}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
        {tr({
          ja: 'near より手前・far より奥・左右上下の面の外側はクリッピングされます。three.js はさらに、描く前にオブジェクトの境界球が視錐台と交わるか調べ、交わらなければ描画命令自体を出しません（frustum culling）。F は near を大きくする、E は far を小さくする、D と G は fov を広げると変化を見られます。',
          en: 'Geometry in front of near, beyond far, or outside the side planes is clipped. three.js also tests each object’s bounding sphere against the frustum before drawing and skips the draw call entirely if they do not intersect (frustum culling). Try raising near for F, lowering far for E, and widening fov for D and G.',
        })}
      </p>
    </Panel>
  )
}
