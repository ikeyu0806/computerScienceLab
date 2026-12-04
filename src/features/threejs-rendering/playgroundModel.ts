export type GeometryId = 'box' | 'sphere' | 'torusKnot'
export type MaterialId = 'basic' | 'lambert' | 'standard'

export interface PlaygroundSettings {
  geometry: GeometryId
  material: MaterialId
  wireframe: boolean
  roughness: number
  metalness: number
  ambient: boolean
  directional: boolean
  point: boolean
}

export const DEFAULT_SETTINGS: PlaygroundSettings = {
  geometry: 'box',
  material: 'standard',
  wireframe: false,
  roughness: 0.4,
  metalness: 0.2,
  ambient: true,
  directional: true,
  point: false,
}

export const GEOMETRIES: Record<GeometryId, { cls: string; tag: string; args: number[] }> = {
  box: { cls: 'BoxGeometry', tag: 'boxGeometry', args: [1.5, 1.5, 1.5] },
  sphere: { cls: 'SphereGeometry', tag: 'sphereGeometry', args: [1, 32, 16] },
  torusKnot: { cls: 'TorusKnotGeometry', tag: 'torusKnotGeometry', args: [0.8, 0.28, 128, 16] },
}

export const MATERIALS: Record<MaterialId, { cls: string; tag: string }> = {
  basic: { cls: 'MeshBasicMaterial', tag: 'meshBasicMaterial' },
  lambert: { cls: 'MeshLambertMaterial', tag: 'meshLambertMaterial' },
  standard: { cls: 'MeshStandardMaterial', tag: 'meshStandardMaterial' },
}

export const MESH_COLOR = '#6366f1'

function materialProps(s: PlaygroundSettings): string[] {
  const props = [`color: '${MESH_COLOR}'`]
  if (s.material === 'standard') props.push(`roughness: ${s.roughness}`, `metalness: ${s.metalness}`)
  if (s.wireframe) props.push('wireframe: true')
  return props
}

/** 現在の設定と等価な素の three.js のコードを生成する */
export function vanillaCode(s: PlaygroundSettings): string {
  const g = GEOMETRIES[s.geometry]
  const m = MATERIALS[s.material]
  const lines = [
    `import * as THREE from 'three'`,
    ``,
    `const scene = new THREE.Scene()`,
    `const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100)`,
    `camera.position.set(4, 3, 6)`,
    `camera.lookAt(0, 0, 0)`,
    ``,
    `const mesh = new THREE.Mesh(`,
    `  new THREE.${g.cls}(${g.args.join(', ')}),`,
    `  new THREE.${m.cls}({ ${materialProps(s).join(', ')} }),`,
    `)`,
    `const parent = new THREE.Group()`,
    `parent.add(mesh)`,
    `scene.add(parent)`,
  ]
  if (s.ambient) lines.push(``, `scene.add(new THREE.AmbientLight(0xffffff, 0.35))`)
  if (s.directional) {
    lines.push(``, `const sun = new THREE.DirectionalLight(0xffffff, 2)`, `sun.position.set(3, 5, 2)`, `scene.add(sun)`)
  }
  if (s.point) {
    lines.push(``, `const bulb = new THREE.PointLight(0xffd29a, 30)`, `bulb.position.set(-2, 1.5, 2)`, `scene.add(bulb)`)
  }
  lines.push(
    ``,
    `const renderer = new THREE.WebGLRenderer({ antialias: true })`,
    `renderer.setSize(width, height)`,
    `document.body.appendChild(renderer.domElement)`,
    ``,
    `// requestAnimationFrame を使った毎フレームの描画ループ`,
    `renderer.setAnimationLoop(() => {`,
    `  parent.rotation.y += 0.01`,
    `  renderer.render(scene, camera)`,
    `})`,
  )
  return lines.join('\n')
}

/** 同じ内容を @react-three/fiber の JSX で書いたもの */
export function jsxCode(s: PlaygroundSettings): string {
  const g = GEOMETRIES[s.geometry]
  const m = MATERIALS[s.material]
  const attrs = [`color="${MESH_COLOR}"`]
  if (s.material === 'standard') attrs.push(`roughness={${s.roughness}}`, `metalness={${s.metalness}}`)
  if (s.wireframe) attrs.push('wireframe')
  const lines = [
    `<Canvas camera={{ position: [4, 3, 6], fov: 50 }}>`,
    `  <group ref={parentRef}>`,
    `    <mesh>`,
    `      <${g.tag} args={[${g.args.join(', ')}]} />`,
    `      <${m.tag} ${attrs.join(' ')} />`,
    `    </mesh>`,
    `  </group>`,
  ]
  if (s.ambient) lines.push(`  <ambientLight intensity={0.35} />`)
  if (s.directional) lines.push(`  <directionalLight position={[3, 5, 2]} intensity={2} />`)
  if (s.point) lines.push(`  <pointLight position={[-2, 1.5, 2]} intensity={30} color="#ffd29a" />`)
  lines.push(`</Canvas>`, ``, `// useFrame((_, dt) => { parentRef.current.rotation.y += dt })`)
  return lines.join('\n')
}
