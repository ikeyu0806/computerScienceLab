import { useI18n } from '../../i18n'
import { Panel, Prose } from '../../components/ui'
import Playground from './Playground'
import SceneGraphSection from './SceneGraphSection'
import CameraSection from './CameraSection'
import PipelineSection from './PipelineSection'

const MAPPING = `// R3F (JSX)                          // 素の three.js / vanilla three.js
<mesh position={[1, 0, 0]}>           const mesh = new THREE.Mesh(
  <boxGeometry args={[1, 1, 1]} />      new THREE.BoxGeometry(1, 1, 1),
  <meshStandardMaterial               new THREE.MeshStandardMaterial({ color: 'hotpink' }),
    color="hotpink" />                )
</mesh>                               mesh.position.set(1, 0, 0)`

export default function ThreeRenderingPage() {
  const { tr } = useI18n()
  return (
    <div className="space-y-6">
      <Panel title={tr({ ja: '三本柱: Scene・Camera・Renderer', en: 'The three pillars: Scene, Camera, Renderer' })}>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              name: 'Scene',
              body: tr({
                ja: '描きたいものを入れる木構造（Object3D のツリー）。メッシュ・ライト・グループがぶら下がります。',
                en: 'A tree (of Object3D) holding everything to draw: meshes, lights and groups.',
              }),
            },
            {
              name: 'Camera',
              body: tr({
                ja: 'どこからどの範囲を見るか。位置・向き・視野角（fov）・near / far で決まります。',
                en: 'Where we look from and how much we see: position, orientation, fov, near and far.',
              }),
            },
            {
              name: 'WebGLRenderer',
              body: tr({
                ja: 'Scene を Camera から見た絵にして canvas に描く役。requestAnimationFrame で毎フレーム呼びます。',
                en: 'Draws the Scene as seen from the Camera onto a canvas, once per frame via requestAnimationFrame.',
              }),
            },
          ].map((c) => (
            <div key={c.name} className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
              <p className="font-mono text-sm font-semibold">{c.name}</p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{c.body}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
          {tr({
            ja: 'Mesh = Geometry（頂点と三角形）+ Material（見た目）。@react-three/fiber では JSX のタグが three.js のクラスにそのまま対応します。',
            en: 'Mesh = Geometry (vertices and triangles) + Material (look). In @react-three/fiber, each JSX tag maps straight to a three.js class.',
          })}
        </p>
        <div className="mt-2 overflow-x-auto">
          <pre className="rounded-lg bg-slate-900 p-3 text-xs leading-relaxed text-slate-100">
            <code>{MAPPING}</code>
          </pre>
        </div>
      </Panel>

      <Playground />
      <SceneGraphSection />
      <CameraSection />
      <PipelineSection />

      <Panel title={tr({ ja: 'E. 解説', en: 'E. Explanation' })}>
        <Prose>
          {tr({
            ja: (
              <>
                <h3>なぜ GPU は三角形で考えるのか</h3>
                <p>
                  どんな立体も、細かい三角形の集まり（メッシュ）で近似できます。三角形は 3 点が必ず同一平面に乗り、内側の判定も補間も単純な計算で済むため、GPU
                  は「三角形を大量に・並列に」処理するようにできています。立方体は 12 枚、球は数百〜数千枚の三角形です。上のワイヤーフレームで確かめられます。
                </p>
                <h3>座標変換の流れ</h3>
                <p>
                  頂点は <strong>モデル行列</strong>（ローカル → ワールド。親の行列も掛かる）→ <strong>ビュー行列</strong>（ワールド → カメラ）→{' '}
                  <strong>投影行列</strong>（カメラ → クリップ空間）の順に変換されます。この 3 つの行列積は<strong>頂点シェーダ</strong>で行い、結果が
                  <code>gl_Position</code> です。その後 w で割って NDC、ビューポート変換でピクセル座標になり、<strong>ラスタライズ</strong>で三角形がフラグメントに分解され、
                  <strong>フラグメントシェーダ</strong>が各ピクセルの色を決めます。透視投影では視錐台（四角錐台）が立方体に押しつぶされるため、遠いものほど小さく見えます。
                  平行投影では直方体がそのまま立方体になるので、大きさが距離に依存しません。
                </p>
                <h3>ライトとマテリアル</h3>
                <p>
                  <code>MeshBasicMaterial</code> はライトを無視して色をそのまま塗ります。<code>MeshLambertMaterial</code> は面の向きと光の角度から決まる拡散反射のみ、
                  <code>MeshStandardMaterial</code> は物理ベース（PBR）で、<code>roughness</code>（表面の粗さ）と <code>metalness</code>（金属らしさ）で質感を表します。
                  ライトは <code>AmbientLight</code>（全体を一様に照らす）、<code>DirectionalLight</code>（太陽のように平行な光）、<code>PointLight</code>（電球のように一点から放射）が基本です。
                </p>
                <h3>描画ループ</h3>
                <p>
                  アニメーションは「状態を少し更新して、1 フレーム描く」の繰り返しです。素の three.js では <code>renderer.setAnimationLoop</code>（内部で
                  <code>requestAnimationFrame</code> を使う）の中で <code>renderer.render(scene, camera)</code> を呼びます。静止した画面では毎フレーム描く必要がないので、
                  このページのカメラの図のように必要なときだけ描く（<code>frameloop="demand"</code>）こともできます。
                </p>
                <h3>React Three Fiber とその先</h3>
                <p>
                  @react-three/fiber は three.js 用の <strong>React レンダラー</strong>です。React が DOM ではなく three.js のオブジェクトツリーを組み立てるので、
                  このサイトの 3D 表示も <code>&lt;mesh&gt;</code> のような JSX で書いています。<code>useFrame</code> は毎フレーム呼ばれるフックです。
                  また、最近の three.js には WebGL に代わる新しい GPU API の WebGPU を使う <code>WebGPURenderer</code> も用意されています。ここで説明したシーン・カメラ・座標変換の考え方は共通です。
                </p>
              </>
            ),
            en: (
              <>
                <h3>Why GPUs think in triangles</h3>
                <p>
                  Any solid can be approximated by a mesh of small triangles. Three points always lie on one plane, and testing whether a point is inside or interpolating values across it is simple
                  arithmetic, so GPUs are built to process huge numbers of triangles in parallel. A cube is 12 triangles; a sphere is hundreds to thousands. Turn on wireframe above to see them.
                </p>
                <h3>The chain of transforms</h3>
                <p>
                  A vertex goes through the <strong>model matrix</strong> (local → world, with parents folded in), the <strong>view matrix</strong> (world → camera) and the{' '}
                  <strong>projection matrix</strong> (camera → clip space). The <strong>vertex shader</strong> performs this product and writes <code>gl_Position</code>. Dividing by w gives NDC, the
                  viewport transform gives pixels, <strong>rasterization</strong> splits triangles into fragments, and the <strong>fragment shader</strong> decides each pixel’s color. Perspective
                  squashes the frustum into a cube, so distant things look smaller; orthographic maps a box to the cube, so size does not depend on distance.
                </p>
                <h3>Lights and materials</h3>
                <p>
                  <code>MeshBasicMaterial</code> ignores lights and paints a flat color. <code>MeshLambertMaterial</code> adds diffuse shading from the surface angle to the light.{' '}
                  <code>MeshStandardMaterial</code> is physically based (PBR): <code>roughness</code> and <code>metalness</code> describe the surface. The basic lights are{' '}
                  <code>AmbientLight</code> (uniform fill), <code>DirectionalLight</code> (parallel rays like the sun) and <code>PointLight</code> (radiates from a point like a bulb).
                </p>
                <h3>The render loop</h3>
                <p>
                  Animation is “update the state a little, draw one frame” on repeat. In vanilla three.js you call <code>renderer.render(scene, camera)</code> inside{' '}
                  <code>renderer.setAnimationLoop</code>, which uses <code>requestAnimationFrame</code>. A still scene need not redraw every frame, so you can render only on demand
                  (<code>frameloop="demand"</code>), as the camera demo above does.
                </p>
                <h3>React Three Fiber and beyond</h3>
                <p>
                  @react-three/fiber is a <strong>React renderer</strong> for three.js: React builds a tree of three.js objects instead of DOM nodes, which is how this site writes its 3D views
                  with JSX like <code>&lt;mesh&gt;</code>. <code>useFrame</code> is a hook called every frame. Modern three.js also ships a <code>WebGPURenderer</code> that targets the WebGPU API instead of WebGL;
                  the ideas of scene, camera and coordinate transforms stay the same.
                </p>
              </>
            ),
          })}
        </Prose>
      </Panel>
    </div>
  )
}
