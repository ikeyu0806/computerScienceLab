import { useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Billboard, OrbitControls, Text } from '@react-three/drei'
import type { Group } from 'three'
import { useI18n } from '../../i18n'
import { Panel, Select, Slider } from '../../components/ui'
import {
  DEFAULT_SETTINGS,
  GEOMETRIES,
  MESH_COLOR,
  jsxCode,
  vanillaCode,
  type GeometryId,
  type MaterialId,
  type PlaygroundSettings,
} from './playgroundModel'

function Geo({ id }: { id: GeometryId }) {
  switch (id) {
    case 'box': {
      const [a, b, c] = GEOMETRIES.box.args
      return <boxGeometry args={[a, b, c]} />
    }
    case 'sphere': {
      const [a, b, c] = GEOMETRIES.sphere.args
      return <sphereGeometry args={[a, b, c]} />
    }
    case 'torusKnot': {
      const [a, b, c, d] = GEOMETRIES.torusKnot.args
      return <torusKnotGeometry args={[a, b, c, d]} />
    }
  }
}

function Mat({ s }: { s: PlaygroundSettings }) {
  switch (s.material) {
    case 'basic':
      return <meshBasicMaterial color={MESH_COLOR} wireframe={s.wireframe} />
    case 'lambert':
      return <meshLambertMaterial color={MESH_COLOR} wireframe={s.wireframe} />
    case 'standard':
      return <meshStandardMaterial color={MESH_COLOR} roughness={s.roughness} metalness={s.metalness} wireframe={s.wireframe} />
  }
}

function Label({ position, children }: { position: [number, number, number]; children: string }) {
  return (
    <Billboard position={position}>
      <Text fontSize={0.28} color="#f8fafc" outlineWidth={0.03} outlineColor="#0f172a" anchorX="center">
        {children}
      </Text>
    </Billboard>
  )
}

function World({ s, animate }: { s: PlaygroundSettings; animate: boolean }) {
  const parent = useRef<Group>(null)
  useFrame((_, dt) => {
    if (animate && parent.current) parent.current.rotation.y += dt * 0.8
  })
  return (
    <>
      {s.ambient && <ambientLight intensity={0.35} />}
      {s.directional && <directionalLight position={[3, 5, 2]} intensity={2} />}
      {s.point && (
        <>
          <pointLight position={[-2, 1.5, 2]} intensity={30} color="#ffd29a" />
          <mesh position={[-2, 1.5, 2]}>
            <sphereGeometry args={[0.1, 12, 8]} />
            <meshBasicMaterial color="#fbbf24" />
          </mesh>
          <Label position={[-2, 1.9, 2]}>PointLight</Label>
        </>
      )}
      <group ref={parent} position={[0, 0.6, 0]}>
        <mesh>
          <Geo id={s.geometry} />
          <Mat s={s} />
        </mesh>
        {/* 子オブジェクト: 親の回転に引きずられて公転する */}
        <group position={[2.4, 0.2, 0]}>
          <mesh>
            <boxGeometry args={[0.4, 0.4, 0.4]} />
            <meshStandardMaterial color="#f97316" roughness={0.5} />
          </mesh>
          <Label position={[0, 0.55, 0]}>child</Label>
        </group>
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.2, 0]}>
        <planeGeometry args={[10, 10]} />
        <meshStandardMaterial color="#64748b" roughness={0.9} side={2} />
      </mesh>
      <gridHelper args={[10, 10, '#94a3b8', '#94a3b8']} position={[0, -1.19, 0]} />
    </>
  )
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="inline-flex items-center gap-1.5 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-indigo-600" />
      {label}
    </label>
  )
}

export default function Playground() {
  const { tr } = useI18n()
  const [s, setS] = useState<PlaygroundSettings>(DEFAULT_SETTINGS)
  const [animate, setAnimate] = useState(true)
  const [tab, setTab] = useState<'vanilla' | 'jsx'>('vanilla')
  const set = (patch: Partial<PlaygroundSettings>) => setS((p) => ({ ...p, ...patch }))
  const code = tab === 'vanilla' ? vanillaCode(s) : jsxCode(s)

  return (
    <Panel title={tr({ ja: 'A. プレイグラウンド: 設定とコードの対応', en: 'A. Playground: settings ↔ code' })}>
      <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
        {tr({
          ja: 'ジオメトリ（形）とマテリアル（質感）を組み合わせたものが Mesh です。設定を変えると、右のコードも同じ内容に書き換わります。ドラッグで視点を回せます。',
          en: 'A Mesh is a geometry (shape) plus a material (surface look). Change a setting and the code on the right is rewritten to match. Drag to orbit the view.',
        })}
      </p>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Select<GeometryId>
          label={tr({ ja: 'ジオメトリ', en: 'Geometry' })}
          value={s.geometry}
          onChange={(geometry) => set({ geometry })}
          options={[
            { value: 'box', label: 'Box' },
            { value: 'sphere', label: 'Sphere' },
            { value: 'torusKnot', label: 'TorusKnot' },
          ]}
        />
        <Select<MaterialId>
          label={tr({ ja: 'マテリアル', en: 'Material' })}
          value={s.material}
          onChange={(material) => set({ material })}
          options={[
            { value: 'basic', label: tr({ ja: 'Basic（光を無視）', en: 'Basic (unlit)' }) },
            { value: 'lambert', label: tr({ ja: 'Lambert（拡散のみ）', en: 'Lambert (diffuse)' }) },
            { value: 'standard', label: tr({ ja: 'Standard（PBR）', en: 'Standard (PBR)' }) },
          ]}
        />
        <Check label={tr({ ja: 'ワイヤーフレーム', en: 'Wireframe' })} checked={s.wireframe} onChange={(wireframe) => set({ wireframe })} />
        <Check label={tr({ ja: '回転アニメーション', en: 'Animate' })} checked={animate} onChange={setAnimate} />
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        {s.material === 'standard' ? (
          <>
            <Slider label="roughness" value={s.roughness} min={0} max={1} step={0.05} onChange={(roughness) => set({ roughness })} format={(v) => v.toFixed(2)} />
            <Slider label="metalness" value={s.metalness} min={0} max={1} step={0.05} onChange={(metalness) => set({ metalness })} format={(v) => v.toFixed(2)} />
          </>
        ) : (
          <span className="text-xs text-slate-500">
            {tr({ ja: 'roughness / metalness は Standard マテリアルのみ', en: 'roughness / metalness exist on the Standard material only' })}
          </span>
        )}
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="text-sm text-slate-600 dark:text-slate-400">{tr({ ja: 'ライト:', en: 'Lights:' })}</span>
        <Check label="Ambient" checked={s.ambient} onChange={(ambient) => set({ ambient })} />
        <Check label="Directional" checked={s.directional} onChange={(directional) => set({ directional })} />
        <Check label="Point" checked={s.point} onChange={(point) => set({ point })} />
      </div>
      {s.material !== 'basic' && !s.ambient && !s.directional && !s.point && (
        <p className="mb-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          {tr({
            ja: 'ライトが 1 つもないので、光を計算するマテリアルは真っ黒になります。Basic は光を無視するので色が見えます。',
            en: 'With no lights, materials that compute lighting render black. Basic ignores lights, so its color stays visible.',
          })}
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="aspect-[4/3] w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
          <Canvas frameloop={animate ? 'always' : 'demand'} camera={{ position: [4, 3, 6], fov: 50 }}>
            <World s={s} animate={animate} />
            <OrbitControls enablePan={false} />
          </Canvas>
        </div>
        <div className="min-w-0">
          <div className="mb-2 flex gap-2" role="tablist">
            {(['vanilla', 'jsx'] as const).map((id) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`rounded-md px-3 py-1 text-sm font-medium ${
                  tab === id
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-200'
                }`}
              >
                {id === 'vanilla' ? tr({ ja: '素の three.js', en: 'Vanilla three.js' }) : 'React Three Fiber (JSX)'}
              </button>
            ))}
          </div>
          <pre className="max-h-[22rem] overflow-auto rounded-lg bg-slate-900 p-3 text-xs leading-relaxed text-slate-100">
            <code>{code}</code>
          </pre>
        </div>
      </div>
    </Panel>
  )
}
