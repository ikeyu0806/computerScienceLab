/** シード付き擬似乱数（mulberry32）。0 以上 1 未満を返す */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 標準正規分布（Box-Muller） */
export function gaussian(rng: () => number): number {
  const u = Math.max(rng(), 1e-12)
  const v = rng()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

export type Activation = 'tanh' | 'relu' | 'sigmoid' | 'linear'
export type OptimizerKind = 'sgd' | 'adam'

/** W[l][j][i]: 層 l の j 番目のニューロンへ、前の層の i 番目から来る重み */
export interface Network {
  sizes: number[]
  activation: Activation
  W: number[][][]
  b: number[][]
  // Adam の状態
  mW: number[][][]
  vW: number[][][]
  mb: number[][]
  vb: number[][]
  t: number
}

const zerosLike3 = (w: number[][][]): number[][][] => w.map((l) => l.map((r) => r.map(() => 0)))
const zerosLike2 = (b: number[][]): number[][] => b.map((l) => l.map(() => 0))

const sigmoid = (z: number): number => 1 / (1 + Math.exp(-z))

function activate(kind: Activation, z: number): number {
  switch (kind) {
    case 'tanh':
      return Math.tanh(z)
    case 'relu':
      return z > 0 ? z : 0
    case 'sigmoid':
      return sigmoid(z)
    case 'linear':
      return z
  }
}

/** z と a = activate(z) から導関数を求める */
function derivative(kind: Activation, z: number, a: number): number {
  switch (kind) {
    case 'tanh':
      return 1 - a * a
    case 'relu':
      return z > 0 ? 1 : 0
    case 'sigmoid':
      return a * (1 - a)
    case 'linear':
      return 1
  }
}

/** sizes は入力・隠れ層・出力の各ニューロン数。例: [2, 4, 4, 1]。出力は常にシグモイド */
export function createNetwork(sizes: number[], activation: Activation, rng: () => number): Network {
  const W: number[][][] = []
  const b: number[][] = []
  for (let l = 1; l < sizes.length; l++) {
    const fanIn = sizes[l - 1]
    // ReLU は He、それ以外は Xavier 初期化
    const std = activation === 'relu' && l < sizes.length - 1 ? Math.sqrt(2 / fanIn) : Math.sqrt(1 / fanIn)
    W.push(Array.from({ length: sizes[l] }, () => Array.from({ length: fanIn }, () => gaussian(rng) * std)))
    b.push(new Array<number>(sizes[l]).fill(0))
  }
  return { sizes, activation, W, b, mW: zerosLike3(W), vW: zerosLike3(W), mb: zerosLike2(b), vb: zerosLike2(b), t: 0 }
}

/** 重みだけを複製する（描画用のスナップショット） */
export function cloneNetwork(net: Network): Network {
  return {
    ...net,
    sizes: [...net.sizes],
    W: net.W.map((l) => l.map((r) => [...r])),
    b: net.b.map((l) => [...l]),
    mW: [],
    vW: [],
    mb: [],
    vb: [],
  }
}

export interface ForwardResult {
  /** 各層の線形和 z（入力層は空） */
  zs: number[][]
  /** 各層の活性化 a（as[0] は入力） */
  as: number[][]
}

export function forward(net: Network, input: readonly number[]): ForwardResult {
  const as: number[][] = [[...input]]
  const zs: number[][] = [[]]
  const last = net.W.length - 1
  for (let l = 0; l <= last; l++) {
    const prev = as[l]
    const z = net.W[l].map((row, j) => {
      let s = net.b[l][j]
      for (let i = 0; i < row.length; i++) s += row[i] * prev[i]
      return s
    })
    zs.push(z)
    as.push(z.map((v) => (l === last ? sigmoid(v) : activate(net.activation, v))))
  }
  return { zs, as }
}

/** クラス 1 である確率 */
export function predict(net: Network, input: readonly number[]): number {
  const { as } = forward(net, input)
  return as[as.length - 1][0]
}

const EPS = 1e-12

/** 二値交差エントロピー */
export function bce(p: number, y: number): number {
  const q = Math.min(1 - EPS, Math.max(EPS, p))
  return -(y * Math.log(q) + (1 - y) * Math.log(1 - q))
}

export function evaluate(net: Network, xs: number[][], ys: number[]): { loss: number; accuracy: number } {
  let loss = 0
  let correct = 0
  for (let n = 0; n < xs.length; n++) {
    const p = predict(net, xs[n])
    loss += bce(p, ys[n])
    if (p >= 0.5 === (ys[n] === 1)) correct++
  }
  return { loss: loss / xs.length, accuracy: correct / xs.length }
}

/** 全データの平均勾配（誤差逆伝播）。gW, gb は net と同じ形 */
export function gradients(net: Network, xs: number[][], ys: number[]): { gW: number[][][]; gb: number[][]; loss: number } {
  const gW = zerosLike3(net.W)
  const gb = zerosLike2(net.b)
  const L = net.W.length
  let loss = 0
  for (let n = 0; n < xs.length; n++) {
    const { zs, as } = forward(net, xs[n])
    const p = as[L][0]
    loss += bce(p, ys[n])
    // シグモイド + 交差エントロピーの組では出力層の δ は p − y になる
    let delta = [p - ys[n]]
    for (let l = L - 1; l >= 0; l--) {
      for (let j = 0; j < delta.length; j++) {
        gb[l][j] += delta[j]
        for (let i = 0; i < net.W[l][j].length; i++) gW[l][j][i] += delta[j] * as[l][i]
      }
      if (l > 0) {
        const next = new Array<number>(net.sizes[l]).fill(0)
        for (let i = 0; i < next.length; i++) {
          let s = 0
          for (let j = 0; j < delta.length; j++) s += net.W[l][j][i] * delta[j]
          next[i] = s * derivative(net.activation, zs[l][i], as[l][i])
        }
        delta = next
      }
    }
  }
  const inv = 1 / xs.length
  for (let l = 0; l < L; l++) {
    for (let j = 0; j < gb[l].length; j++) {
      gb[l][j] *= inv
      for (let i = 0; i < gW[l][j].length; i++) gW[l][j][i] *= inv
    }
  }
  return { gW, gb, loss: loss * inv }
}

export interface TrainOptions {
  lr: number
  optimizer: OptimizerKind
}

const B1 = 0.9
const B2 = 0.999
const AEPS = 1e-8

/** 全データで 1 エポック（= 1 回の更新）学習し、更新前の平均損失を返す */
export function trainEpoch(net: Network, xs: number[][], ys: number[], opts: TrainOptions): number {
  const { gW, gb, loss } = gradients(net, xs, ys)
  net.t += 1
  const c1 = 1 - Math.pow(B1, net.t)
  const c2 = 1 - Math.pow(B2, net.t)
  const step = (w: number, g: number, m: number[], v: number[], k: number): number => {
    if (opts.optimizer === 'sgd') return w - opts.lr * g
    m[k] = B1 * m[k] + (1 - B1) * g
    v[k] = B2 * v[k] + (1 - B2) * g * g
    return w - (opts.lr * (m[k] / c1)) / (Math.sqrt(v[k] / c2) + AEPS)
  }
  for (let l = 0; l < net.W.length; l++) {
    for (let j = 0; j < net.W[l].length; j++) {
      net.b[l][j] = step(net.b[l][j], gb[l][j], net.mb[l], net.vb[l], j)
      for (let i = 0; i < net.W[l][j].length; i++) {
        net.W[l][j][i] = step(net.W[l][j][i], gW[l][j][i], net.mW[l][j], net.vW[l][j], i)
      }
    }
  }
  return loss
}
