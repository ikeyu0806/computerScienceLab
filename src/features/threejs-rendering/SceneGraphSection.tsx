import { useState, type ReactNode } from 'react'
import { useI18n } from '../../i18n'
import { Panel, Slider } from '../../components/ui'
import type { V3 } from './pipeline'
import { localToWorld, matrixRows, type ParentTransform } from './sceneGraph'

const f = (n: number) => (Math.abs(n) < 0.005 ? 0 : n).toFixed(2)
const vec = (v: V3) => `(${f(v[0])}, ${f(v[1])}, ${f(v[2])})`

function Node({ label, kind, depth, highlight }: { label: string; kind: string; depth: number; highlight?: boolean }) {
  return (
    <div style={{ marginLeft: depth * 20 }} className="flex items-center gap-2 py-0.5">
      {depth > 0 && <span className="text-slate-400">└</span>}
      <span
        className={`rounded-md border px-2 py-0.5 font-mono text-xs ${
          highlight
            ? 'border-indigo-500 bg-indigo-50 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-100'
            : 'border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-800'
        }`}
      >
        {label}
      </span>
      <span className="text-xs text-slate-500">{kind}</span>
    </div>
  )
}

function TopView({ parent, local, world }: { parent: ParentTransform; local: V3; world: V3 }) {
  const { tr } = useI18n()
  const S = 28 // 1 単位 = 28px
  const sx = (x: number) => 150 + x * S
  const sz = (z: number) => 110 + z * S
  const origin = localToWorld(parent, [0, 0, 0])
  const ax = localToWorld(parent, [1, 0, 0])
  const az = localToWorld(parent, [0, 0, 1])
  return (
    <svg viewBox="0 0 300 220" role="img" aria-label={tr({ ja: '真上から見た親と子の位置', en: 'Top-down view of parent and child' })} className="w-full max-w-sm rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
      <line x1="0" y1={sz(0)} x2="300" y2={sz(0)} stroke="#94a3b8" strokeWidth="0.5" />
      <line x1={sx(0)} y1="0" x2={sx(0)} y2="220" stroke="#94a3b8" strokeWidth="0.5" />
      <text x="294" y={sz(0) - 4} textAnchor="end" fontSize="9" fill="#64748b">+x</text>
      <text x={sx(0) + 4} y="214" fontSize="9" fill="#64748b">+z</text>
      <text x="6" y="12" fontSize="9" fill="#64748b">{tr({ ja: '真上から（World 軸）。x′・z′ は親のローカル軸', en: 'Top-down (world axes). x′, z′ are the parent’s local axes' })}</text>
      {/* 親のローカル軸（親のスケールを含む 1 単位） */}
      <line x1={sx(origin[0])} y1={sz(origin[2])} x2={sx(ax[0])} y2={sz(ax[2])} stroke="#6366f1" strokeWidth="2" />
      <line x1={sx(origin[0])} y1={sz(origin[2])} x2={sx(az[0])} y2={sz(az[2])} stroke="#6366f1" strokeWidth="2" strokeDasharray="4 3" />
      <text x={sx(ax[0]) + 3} y={sz(ax[2]) - 3} fontSize="9" fill="#4f46e5" className="dark:fill-indigo-300">x′</text>
      <text x={sx(az[0]) + 3} y={sz(az[2]) + 10} fontSize="9" fill="#4f46e5" className="dark:fill-indigo-300">z′</text>
      <rect x={sx(origin[0]) - 5} y={sz(origin[2]) - 5} width="10" height="10" fill="#6366f1" />
      <text x={sx(origin[0]) - 8} y={sz(origin[2]) + 18} fontSize="10" fill="#4f46e5" className="dark:fill-indigo-300">parent</text>
      {/* 子: ローカル座標系での位置を破線で、ワールドでの位置を点で */}
      <line x1={sx(origin[0])} y1={sz(origin[2])} x2={sx(world[0])} y2={sz(world[2])} stroke="#f97316" strokeWidth="1.5" strokeDasharray="2 2" />
      <circle cx={sx(world[0])} cy={sz(world[2])} r="6" fill="#f97316" />
      <text x={sx(world[0]) + 8} y={sz(world[2]) - 8} fontSize="10" fill="#c2410c" className="dark:fill-orange-300">child</text>
      <title>{vec(local)}</title>
    </svg>
  )
}

export default function SceneGraphSection() {
  const { tr } = useI18n()
  const [px, setPx] = useState(1.5)
  const [rot, setRot] = useState(40)
  const [scale, setScale] = useState(1)
  const [cx, setCx] = useState(2)
  const [cz, setCz] = useState(0.5)
  const parent: ParentTransform = { position: [px, 0, 0], rotationY: rot, scale }
  const local: V3 = [cx, 0, cz]
  const world = localToWorld(parent, local)
  const rows = matrixRows(parent)

  const cell = (children: ReactNode) => <td className="px-2 py-1 font-mono text-xs tabular-nums">{children}</td>

  return (
    <Panel title={tr({ ja: 'B. シーングラフ: 親の変換は子に引き継がれる', en: 'B. Scene graph: a parent’s transform is inherited by its children' })}>
      <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
        {tr({
          ja: 'three.js のオブジェクトは木構造（Object3D のツリー）でつながります。子の position は「親から見た」ローカル座標で、ワールド座標は 親の行列 × ローカル座標 で決まります。親を動かすと子も一緒に動きます。',
          en: 'three.js objects form a tree of Object3D. A child’s position is local, relative to its parent; its world position is parentMatrix × local. Move the parent and the child follows.',
        })}
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <div className="mb-3 overflow-x-auto rounded-lg border border-slate-200 p-3 dark:border-slate-700">
            <Node label="scene" kind="Scene" depth={0} />
            <Node label="camera" kind="PerspectiveCamera" depth={1} />
            <Node label="sun" kind="DirectionalLight" depth={1} />
            <Node label="parent" kind="Group" depth={1} highlight />
            <Node label="child" kind="Mesh" depth={2} highlight />
          </div>
          <div className="flex flex-col items-start gap-2">
            <Slider label={tr({ ja: '親 position.x', en: 'parent position.x' })} value={px} min={-3} max={3} step={0.1} onChange={setPx} format={f} />
            <Slider label={tr({ ja: '親 rotation.y (°)', en: 'parent rotation.y (°)' })} value={rot} min={-180} max={180} step={5} onChange={setRot} format={(v) => `${v}°`} />
            <Slider label={tr({ ja: '親 scale', en: 'parent scale' })} value={scale} min={0.5} max={2} step={0.1} onChange={setScale} format={f} />
            <Slider label={tr({ ja: '子 local x', en: 'child local x' })} value={cx} min={-3} max={3} step={0.1} onChange={setCx} format={f} />
            <Slider label={tr({ ja: '子 local z', en: 'child local z' })} value={cz} min={-3} max={3} step={0.1} onChange={setCz} format={f} />
          </div>
        </div>
        <div className="min-w-0 space-y-3">
          <TopView parent={parent} local={local} world={world} />
          <div className="overflow-x-auto">
            <table className="text-left text-sm">
              <tbody>
                <tr>
                  <th className="px-2 py-1 font-medium">{tr({ ja: '子のローカル座標', en: 'Child local position' })}</th>
                  {cell(vec(local))}
                </tr>
                <tr>
                  <th className="px-2 py-1 font-medium">{tr({ ja: '子のワールド座標', en: 'Child world position' })}</th>
                  {cell(vec(world))}
                </tr>
              </tbody>
            </table>
          </div>
          <div className="overflow-x-auto">
            <p className="mb-1 text-xs text-slate-500">{tr({ ja: '親のワールド行列（scale → rotate → translate を合成した 4×4）', en: 'Parent world matrix (scale → rotate → translate composed into 4×4)' })}</p>
            <table className="rounded border border-slate-300 dark:border-slate-700">
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>{r.map((v, j) => <td key={j} className="px-2 py-0.5 text-right font-mono text-xs tabular-nums">{f(v)}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Panel>
  )
}
