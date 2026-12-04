import { useMemo } from 'react'
import { useI18n } from '../../i18n'
import { Panel } from '../../components/ui'
import { PlaybackControls, useStepper } from '../../components/playback'
import { DEFAULT_PIPELINE, STAGE_IDS, runPipeline, type PipelineResult, type StageId, type V3 } from './pipeline'

const CFG = DEFAULT_PIPELINE
const PX = 20 // 1 ピクセル = 20 SVG 単位
const W = CFG.width * PX
const H = CFG.height * PX
const VERT_LABELS = ['v0', 'v1', 'v2']

const n = (v: number) => (Math.abs(v) < 0.0005 ? 0 : v).toFixed(2)
const rgbCss = (c: V3) => `rgb(${c.map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255)).join(',')})`

/** 3 頂点の (x, y) を、原点を含む範囲に収めて SVG 座標へ（y 上向き） */
function fit(points: [number, number][], size: [number, number], fixed?: number) {
  let max = fixed ?? 0
  if (fixed === undefined) for (const [x, y] of points) max = Math.max(max, Math.abs(x), Math.abs(y))
  max = max * 1.25 || 1
  const s = Math.min(size[0], size[1]) / 2 / max
  const map = (x: number, y: number): [number, number] => [size[0] / 2 + x * s, size[1] / 2 - y * s]
  return { map, s, max }
}

function TrianglePlot({ pts, colors, ndc, clip }: { pts: [number, number][]; colors: boolean; ndc?: boolean; clip?: boolean }) {
  const size: [number, number] = [W, H]
  const { map, s } = fit(pts, size, ndc ? 1 : undefined)
  const p = pts.map(([x, y]) => map(x, y))
  return (
    <>
      {ndc ? (
        <rect x={map(-1, 1)[0]} y={map(-1, 1)[1]} width={2 * s} height={2 * s} fill="none" stroke="#64748b" strokeDasharray="4 3" />
      ) : (
        <>
          <line x1="0" y1={H / 2} x2={W} y2={H / 2} stroke="#94a3b8" strokeWidth="0.7" />
          <line x1={W / 2} y1="0" x2={W / 2} y2={H} stroke="#94a3b8" strokeWidth="0.7" />
        </>
      )}
      <polygon points={p.map((q) => q.join(',')).join(' ')} fill="#6366f1" fillOpacity="0.25" stroke="#6366f1" strokeWidth="2" />
      {p.map((q, i) => (
        <g key={i}>
          <circle cx={q[0]} cy={q[1]} r="5" fill={colors ? rgbCss(CFG.colors[i]) : '#6366f1'} stroke="#0f172a" strokeWidth="1" />
          <text x={q[0] + 8} y={q[1] - 6} fontSize="12" className="fill-slate-800 dark:fill-slate-100">{VERT_LABELS[i]}</text>
        </g>
      ))}
      {ndc && <text x="6" y="14" fontSize="11" className="fill-slate-500">{clip ? 'x/w, y/w (preview)' : 'x, y ∈ [-1, 1]'}</text>}
    </>
  )
}

function PixelGrid({ r, mode }: { r: PipelineResult; mode: StageId }) {
  const poly = r.screen.map((s) => `${s[0] * PX},${s[1] * PX}`).join(' ')
  const cells = mode === 'screen' ? [] : r.fragments
  return (
    <>
      {Array.from({ length: CFG.width + 1 }, (_, i) => (
        <line key={`v${i}`} x1={i * PX} y1="0" x2={i * PX} y2={H} stroke="#94a3b8" strokeWidth="0.4" />
      ))}
      {Array.from({ length: CFG.height + 1 }, (_, i) => (
        <line key={`h${i}`} x1="0" y1={i * PX} x2={W} y2={i * PX} stroke="#94a3b8" strokeWidth="0.4" />
      ))}
      {cells.map((f) => (
        <rect
          key={`${f.px},${f.py}`}
          x={f.px * PX}
          y={f.py * PX}
          width={PX}
          height={PX}
          fill={mode === 'shaded' ? rgbCss(f.rgb) : '#6366f1'}
          fillOpacity={mode === 'shaded' ? 1 : 0.35}
          stroke="#64748b"
          strokeWidth="0.4"
        />
      ))}
      {mode !== 'shaded' && <polygon points={poly} fill={mode === 'screen' ? '#6366f1' : 'none'} fillOpacity="0.25" stroke="#6366f1" strokeWidth="2" />}
      {mode === 'screen' &&
        r.screen.map((s, i) => (
          <g key={i}>
            <circle cx={s[0] * PX} cy={s[1] * PX} r="5" fill="#6366f1" stroke="#0f172a" />
            <text x={s[0] * PX + 8} y={s[1] * PX - 6} fontSize="12" className="fill-slate-800 dark:fill-slate-100">{VERT_LABELS[i]}</text>
          </g>
        ))}
      {mode === 'shaded' &&
        r.screen.map((s, i) => (
          <text key={i} x={s[0] * PX + 6} y={s[1] * PX - 4} fontSize="11" className="fill-slate-800 dark:fill-slate-100">{VERT_LABELS[i]}</text>
        ))}
    </>
  )
}

export default function PipelineSection() {
  const { tr } = useI18n()
  const r = useMemo(() => runPipeline(CFG), [])
  const stepper = useStepper(STAGE_IDS.length, 3)
  const stage = STAGE_IDS[stepper.index]

  const info: Record<StageId, { title: string; body: string; space: string }> = {
    local: {
      title: tr({ ja: '1. ローカル（モデル）空間', en: '1. Local (model) space' }),
      space: 'local',
      body: tr({
        ja: 'ジオメトリが持つ頂点の座標。オブジェクトの中心を原点とした、そのモデル自身の座標系です。',
        en: 'Vertex coordinates as stored in the geometry, in the object’s own coordinate system around its origin.',
      }),
    },
    world: {
      title: tr({ ja: '2. ワールド空間（モデル行列）', en: '2. World space (model matrix)' }),
      space: 'world',
      body: tr({
        ja: 'モデル行列 M = 移動 × 回転 × 拡大（親があれば親の行列も掛かる）を頂点に掛けて、シーン全体で共通の座標へ。拡大 1.2・Y 回転 35°・x へ +0.5 移動。',
        en: 'Multiply by the model matrix M (translate × rotate × scale, with parents folded in) to get scene-wide coordinates. Here: scale 1.2, rotate Y 35°, move +0.5 in x.',
      }),
    },
    view: {
      title: tr({ ja: '3. ビュー（カメラ）空間', en: '3. View (camera) space' }),
      space: 'view',
      body: tr({
        ja: 'ビュー行列 V（カメラのワールド行列の逆行列）で、カメラが原点・視線が -z 向きになる座標へ。z がマイナスほどカメラから遠い。',
        en: 'The view matrix V (inverse of the camera’s world matrix) puts the camera at the origin looking down -z. More negative z means farther away.',
      }),
    },
    clip: {
      title: tr({ ja: '4. クリップ空間（投影行列）', en: '4. Clip space (projection matrix)' }),
      space: 'clip',
      body: tr({
        ja: '投影行列 P で fov・aspect・near・far を反映した 4 次元の同次座標 (x, y, z, w) へ。w は元の奥行き（-z）で、-w ≤ x, y, z ≤ w の範囲だけが画面に残り、はみ出しはここでクリップされます。ここまでが頂点シェーダの仕事です（gl_Position）。',
        en: 'The projection matrix P, built from fov, aspect, near and far, yields homogeneous (x, y, z, w). w equals the original depth (-z). Only -w ≤ x, y, z ≤ w survives; anything outside is clipped here. Everything so far is the vertex shader’s job (gl_Position).',
      }),
    },
    ndc: {
      title: tr({ ja: '5. NDC（正規化デバイス座標）', en: '5. NDC (normalized device coordinates)' }),
      space: 'ndc',
      body: tr({
        ja: 'x, y, z を w で割る（パースペクティブ除算）。見える範囲が x, y, z ∈ [-1, 1] の立方体に収まり、遠い物ほど中心へ寄って小さく見えます。',
        en: 'Divide x, y, z by w (perspective divide). The visible volume becomes the cube [-1, 1]³, and farther points move toward the center, so they look smaller.',
      }),
    },
    screen: {
      title: tr({ ja: '6. スクリーン（ピクセル）座標', en: '6. Screen (pixel) coordinates' }),
      space: 'screen',
      body: tr({
        ja: 'ビューポート変換。NDC の (-1, 1) を左上、(1, -1) を右下へ対応させ、画面サイズ 16×10 ピクセルの座標にします（y は下向き）。z は 0〜1 の深度として深度バッファ用に保存されます。',
        en: 'The viewport transform maps NDC (-1, 1) to the top-left and (1, -1) to the bottom-right of a 16×10-pixel screen (y points down). z becomes a 0–1 depth for the depth buffer.',
      }),
    },
    raster: {
      title: tr({ ja: '7. ラスタライズ', en: '7. Rasterization' }),
      space: 'raster',
      body: tr({
        ja: '三角形がかかるピクセルを探す工程。各ピクセルの中心が三角形の内側にあれば「フラグメント」を 1 つ作ります（青いマス）。GPU は三角形単位でこれを並列に行うのが得意です。',
        en: 'Find which pixels the triangle covers. If a pixel’s center is inside, one fragment is emitted (shaded cells). GPUs excel at doing this for triangles in parallel.',
      }),
    },
    shaded: {
      title: tr({ ja: '8. フラグメントシェーダ', en: '8. Fragment shader' }),
      space: 'shaded',
      body: tr({
        ja: '各フラグメントの色を決めます。ここでは頂点ごとの色（v0 赤・v1 緑・v2 青）を、そのピクセルの位置に応じて補間（透視補正つき）しただけの単純なシェーダです。実際にはライトや質感の計算がここで行われます。',
        en: 'Compute each fragment’s color. This toy shader just interpolates the per-vertex colors (v0 red, v1 green, v2 blue) with perspective correction. Real shaders do the lighting and material math here.',
      }),
    },
  }

  const verts: { label: string; values: string[] }[] = useMemo(() => {
    const lab = ['x', 'y', 'z', 'w']
    const fmt = (vs: number[][]) => vs.map((v) => v.map((x, k) => `${lab[k]}=${n(x)}`).join('  '))
    switch (stage) {
      case 'local': return [{ label: 'local', values: fmt(r.local) }]
      case 'world': return [{ label: 'world = M · local', values: fmt(r.world) }]
      case 'view': return [{ label: 'view = V · world', values: fmt(r.view) }]
      case 'clip': return [{ label: 'clip = P · view', values: fmt(r.clip) }]
      case 'ndc': return [{ label: 'ndc = clip / w', values: fmt(r.ndc) }]
      case 'screen': return [{ label: 'px, py, depth', values: r.screen.map((s) => `px=${n(s[0])}  py=${n(s[1])}  depth=${n(s[2])}`) }]
      case 'raster': return [{ label: 'fragments', values: [`${r.fragments.length} px`] }]
      case 'shaded': return [{ label: 'fragments', values: [`${r.fragments.length} px`] }]
    }
  }, [stage, r])

  const xy = (vs: number[][]): [number, number][] => vs.map((v) => [v[0], v[1]])
  const plot = (() => {
    switch (stage) {
      case 'local': return <TrianglePlot pts={xy(r.local)} colors />
      case 'world': return <TrianglePlot pts={xy(r.world)} colors />
      case 'view': return <TrianglePlot pts={xy(r.view)} colors />
      case 'clip': return <TrianglePlot pts={xy(r.ndc)} colors ndc clip />
      case 'ndc': return <TrianglePlot pts={xy(r.ndc)} colors ndc />
      default: return <PixelGrid r={r} mode={stage} />
    }
  })()

  const cur = info[stage]
  return (
    <Panel title={tr({ ja: 'D. レンダリングパイプライン: 1 枚の三角形の旅', en: 'D. The rendering pipeline: one triangle’s journey' })}>
      <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
        {tr({
          ja: '頂点 v0・v1・v2 の三角形が、行列を掛けられて画面のピクセルになるまでを順に見ます。数値は three.js の行列で実際に計算したものです（カメラ: 位置 (0, 0.5, 4)、fov 60°、near 0.5、far 10）。',
          en: 'Follow a triangle (v0, v1, v2) as matrices carry it to screen pixels. The numbers are computed with real three.js matrices (camera at (0, 0.5, 4), fov 60°, near 0.5, far 10).',
        })}
      </p>
      <div className="mb-3">
        <PlaybackControls stepper={stepper} showSpeed={false} />
      </div>
      <ol className="mb-3 flex flex-wrap gap-1 text-xs" aria-label="stages">
        {STAGE_IDS.map((id, i) => (
          <li key={id}>
            <button
              onClick={() => stepper.setIndex(i)}
              aria-current={i === stepper.index ? 'step' : undefined}
              className={`rounded px-2 py-0.5 ${
                i === stepper.index ? 'bg-indigo-600 text-white' : 'border border-slate-300 dark:border-slate-700'
              }`}
            >
              {info[id].space}
            </button>
          </li>
        ))}
      </ol>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-lg rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800" role="img" aria-label={cur.title}>
            {plot}
          </svg>
          {stage === 'shaded' && (
            <p className="mt-1 text-xs text-slate-500">{tr({ ja: 'v0 = 赤、v1 = 緑、v2 = 青 の頂点色を補間', en: 'Vertex colors interpolated: v0 = red, v1 = green, v2 = blue' })}</p>
          )}
        </div>
        <div className="min-w-0">
          <h3 className="font-semibold">{cur.title}</h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{cur.body}</p>
          <div className="mt-3 overflow-x-auto">
            {verts.map((g) => (
              <div key={g.label}>
                <p className="mb-1 font-mono text-xs text-slate-500">{g.label}</p>
                <table className="text-left">
                  <tbody>
                    {g.values.map((v, i) => (
                      <tr key={i}>
                        {g.values.length === 3 && <th className="pr-3 font-mono text-xs font-medium">{VERT_LABELS[i]}</th>}
                        <td className="whitespace-nowrap font-mono text-xs tabular-nums">{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Panel>
  )
}
