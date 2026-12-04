import { gaussian, mulberry32 } from './mlp'

export type DatasetKind = 'circle' | 'xor' | 'spiral' | 'linear'
export const DATASET_KINDS: DatasetKind[] = ['circle', 'xor', 'spiral', 'linear']

export interface Dataset {
  xs: number[][]
  ys: number[]
}

/**
 * [-1, 1]² の 2 クラスデータ。noise(0..0.5) は座標に足すガウスノイズの大きさ。
 * 同じ seed なら同じ点列になる。
 */
export function makeDataset(kind: DatasetKind, n: number, noise: number, seed: number): Dataset {
  const rng = mulberry32(seed)
  const xs: number[][] = []
  const ys: number[] = []
  const jitter = () => gaussian(rng) * noise * 0.4
  const push = (x: number, y: number, label: number) => {
    xs.push([Math.max(-1.2, Math.min(1.2, x + jitter())), Math.max(-1.2, Math.min(1.2, y + jitter()))])
    ys.push(label)
  }

  if (kind === 'spiral') {
    for (let i = 0; i < n; i++) {
      const label = i % 2
      const t = 0.12 + 0.88 * rng()
      const angle = t * 3 * Math.PI + label * Math.PI
      push(0.95 * t * Math.cos(angle), 0.95 * t * Math.sin(angle), label)
    }
    return { xs, ys }
  }

  while (xs.length < n) {
    const x = rng() * 2 - 1
    const y = rng() * 2 - 1
    if (kind === 'circle') {
      const r = Math.hypot(x, y)
      if (Math.abs(r - 0.55) < 0.07) continue // クラス間に少しだけ余白を空ける
      push(x, y, r < 0.55 ? 1 : 0)
    } else if (kind === 'xor') {
      if (Math.abs(x) < 0.08 || Math.abs(y) < 0.08) continue
      push(x, y, x > 0 !== y > 0 ? 1 : 0)
    } else {
      if (Math.abs(x + y) < 0.15) continue
      push(x, y, x + y > 0 ? 1 : 0)
    }
  }
  return { xs, ys }
}
