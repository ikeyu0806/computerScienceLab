/**
 * Scaled dot-product self-attention の純粋な計算部分。
 *   Attention(Q, K, V) = softmax(Q Kᵀ / √d_k) V   （Vaswani et al., 2017）
 *
 * 学習済みモデルは使わない。埋め込みはトークン文字列のハッシュから決まる乱数、
 * 位置エンコーディングは論文の sin / cos。ヘッドの射影行列は
 *  - designed: 説明できるパターンが出るように手で組んだもの
 *  - random  : シード付き乱数（未学習）
 * のどちらか。
 *
 * d_model = 16 のうち、次のように次元を使い分ける（学習用の簡略化）:
 *  - 次元 0〜7   : 位置エンコーディングだけ（埋め込みは 0）
 *  - 次元 8〜14  : トークン埋め込み（+ 低周波の位置エンコーディング）
 *  - 次元 15     : 埋め込みは 0。低周波の cos 成分なのでほぼ定数 1（BOS ヘッドが使う）
 */

export const D_MODEL = 16
export const D_K = 8
export const MAX_TOKENS = 16

export type Vector = number[]
export type Matrix = number[][]

const EMB_START = 8
const EMB_END = 15 // 排他的
const EMB_NORM = 2

// ---------- 乱数・ハッシュ ----------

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

/** FNV-1a 32bit */
export function hashString(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

function gaussian(rng: () => number): number {
  const u = Math.max(rng(), 1e-12)
  const v = rng()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

// ---------- 行列ユーティリティ ----------

export function zeros(rows: number, cols: number): Matrix {
  return Array.from({ length: rows }, () => new Array<number>(cols).fill(0))
}

export function matmul(a: Matrix, b: Matrix): Matrix {
  const inner = b.length
  const cols = b[0]?.length ?? 0
  return a.map((row) => {
    const out = new Array<number>(cols).fill(0)
    for (let k = 0; k < inner; k++) {
      const x = row[k]
      if (x === 0) continue
      for (let j = 0; j < cols; j++) out[j] += x * b[k][j]
    }
    return out
  })
}

export function dot(a: Vector, b: Vector): number {
  let s = 0
  for (let i = 0; i < a.length; i++) s += a[i] * b[i]
  return s
}

/** 数値的に安定な softmax。-Infinity（マスク）は重み 0 になる */
export function softmax(xs: number[]): number[] {
  const m = Math.max(...xs)
  if (!Number.isFinite(m)) return xs.map(() => 0)
  const exps = xs.map((x) => (x === -Infinity ? 0 : Math.exp(x - m)))
  const sum = exps.reduce((a, b) => a + b, 0)
  return exps.map((e) => e / sum)
}

/** 確率分布のエントロピー（nat）。0 log 0 = 0 */
export function entropy(p: number[]): number {
  let h = 0
  for (const x of p) if (x > 0) h -= x * Math.log(x)
  return h
}

// ---------- トークンと埋め込み ----------

/** 空白で区切るだけの簡易トークナイザ。最大 MAX_TOKENS 個 */
export function tokenize(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean).slice(0, MAX_TOKENS)
}

/** トークン文字列から決まる玩具の埋め込み（学習していない） */
export function tokenEmbedding(token: string): Vector {
  const rng = mulberry32(hashString(token.toLowerCase()))
  const e = new Array<number>(D_MODEL).fill(0)
  for (let d = EMB_START; d < EMB_END; d++) e[d] = gaussian(rng)
  // 低周波 PE の cos 成分（次元 9, 11, 13 ≒ 定数 1）と干渉しないよう、その合計を 0 にする
  const cosDims = [9, 11, 13]
  const mean = cosDims.reduce((s, d) => s + e[d], 0) / cosDims.length
  for (const d of cosDims) e[d] -= mean
  const norm = Math.sqrt(dot(e, e)) || 1
  return e.map((x) => (x / norm) * EMB_NORM)
}

/** 論文の sin / cos 位置エンコーディング */
export function positionalEncoding(n: number): Matrix {
  return Array.from({ length: n }, (_, pos) => {
    const row = new Array<number>(D_MODEL).fill(0)
    for (let i = 0; i < D_MODEL / 2; i++) {
      const angle = pos / Math.pow(10000, (2 * i) / D_MODEL)
      row[2 * i] = Math.sin(angle)
      row[2 * i + 1] = Math.cos(angle)
    }
    return row
  })
}

/** X = 埋め込み + 位置エンコーディング（n × d_model） */
export function embedTokens(tokens: string[]): Matrix {
  const pe = positionalEncoding(tokens.length)
  return tokens.map((t, i) => tokenEmbedding(t).map((x, d) => x + pe[i][d]))
}

// ---------- ヘッド ----------

export type HeadId = 'prev' | 'dup' | 'bos' | 'window' | 'rand1' | 'rand2'
export type HeadKind = 'designed' | 'random'

export interface HeadDef {
  id: HeadId
  kind: HeadKind
  /** d_model × d_k */
  wq: Matrix
  wk: Matrix
  /** d_model × d_k */
  wv: Matrix
}

/** 位置ペア p の角周波数 */
function omega(pair: number): number {
  return 1 / Math.pow(10000, (2 * pair) / D_MODEL)
}

/** 埋め込み次元 8..14 を v の 0..6 へそのまま写す */
function contentValue(): Matrix {
  const w = zeros(D_MODEL, D_K)
  for (let d = 0; d < EMB_END - EMB_START; d++) w[EMB_START + d][d] = 1
  return w
}

/** 直前のトークン: q = PE(i-1) を作る回転、k = PE(j)。内積は j = i-1 で最大 */
function previousTokenHead(strength: number): HeadDef {
  const wq = zeros(D_MODEL, D_K)
  const wk = zeros(D_MODEL, D_K)
  for (let p = 0; p < 4; p++) {
    const c = Math.cos(omega(p))
    const s = Math.sin(omega(p))
    wq[2 * p][2 * p] = c * strength
    wq[2 * p + 1][2 * p] = -s * strength
    wq[2 * p][2 * p + 1] = s * strength
    wq[2 * p + 1][2 * p + 1] = c * strength
    wk[2 * p][2 * p] = 1
    wk[2 * p + 1][2 * p + 1] = 1
  }
  return { id: 'prev', kind: 'designed', wq, wk, wv: contentValue() }
}

/** 同じトークン: q も k も埋め込み部分だけを読む。同じ語どうしで内積が最大 */
function duplicateHead(strength: number): HeadDef {
  const wq = zeros(D_MODEL, D_K)
  const wk = zeros(D_MODEL, D_K)
  for (let d = 0; d < EMB_END - EMB_START; d++) {
    wq[EMB_START + d][d] = strength
    wk[EMB_START + d][d] = 1
  }
  return { id: 'dup', kind: 'designed', wq, wk, wv: contentValue() }
}

/** 先頭トークン: q はほぼ定数（次元 15）、k は先頭ほど大きい（cos 成分の重ね合わせ） */
function firstTokenHead(strength: number): HeadDef {
  const wq = zeros(D_MODEL, D_K)
  const wk = zeros(D_MODEL, D_K)
  const coef = [1, 0.3, 0.2]
  const cosDims = [1, 3, 5]
  for (let m = 0; m < 3; m++) {
    wq[15][m] = strength
    wk[cosDims[m]][m] = coef[m]
  }
  return { id: 'bos', kind: 'designed', wq, wk, wv: contentValue() }
}

/** 近い位置: 低周波の位置ペア（1〜3）どうしの内積。距離が近いほど大きい */
function windowHead(strength: number): HeadDef {
  const wq = zeros(D_MODEL, D_K)
  const wk = zeros(D_MODEL, D_K)
  for (let d = 2; d < 8; d++) {
    wq[d][d] = strength
    wk[d][d] = 1
  }
  return { id: 'window', kind: 'designed', wq, wk, wv: contentValue() }
}

function randomMatrix(rng: () => number, rows: number, cols: number, sigma: number): Matrix {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => gaussian(rng) * sigma))
}

function randomHead(id: HeadId, seed: number): HeadDef {
  const rng = mulberry32(seed)
  const sigma = 0.35
  return {
    id,
    kind: 'random',
    wq: randomMatrix(rng, D_MODEL, D_K, sigma),
    wk: randomMatrix(rng, D_MODEL, D_K, sigma),
    wv: randomMatrix(rng, D_MODEL, D_K, sigma),
  }
}

export const HEADS: HeadDef[] = [
  previousTokenHead(16),
  duplicateHead(3.5),
  firstTokenHead(16),
  windowHead(10),
  randomHead('rand1', 11),
  randomHead('rand2', 23),
]

export function getHead(id: HeadId): HeadDef {
  const h = HEADS.find((x) => x.id === id)
  if (!h) throw new Error(`unknown head: ${id}`)
  return h
}

// ---------- Attention 本体 ----------

export interface AttentionOptions {
  causal: boolean
  /** true で 1/√d_k を掛ける */
  scale: boolean
  /** designed ヘッドの q に掛ける倍率（鋭さ）。random ヘッドには効かない */
  sharpness: number
}

export interface HeadResult {
  q: Matrix
  k: Matrix
  v: Matrix
  /** Q Kᵀ */
  raw: Matrix
  /** (scale が on なら) / √d_k */
  scaled: Matrix
  /** 因果マスク後。未来の位置は -Infinity */
  masked: Matrix
  /** softmax(masked)。各行の合計は 1 */
  weights: Matrix
  /** weights · V */
  output: Matrix
}

export function computeHead(x: Matrix, head: HeadDef, opts: AttentionOptions): HeadResult {
  const gain = head.kind === 'designed' ? opts.sharpness : 1
  const q = matmul(x, head.wq).map((r) => r.map((e) => e * gain))
  const k = matmul(x, head.wk)
  const v = matmul(x, head.wv)
  const raw = q.map((qi) => k.map((kj) => dot(qi, kj)))
  const div = opts.scale ? Math.sqrt(D_K) : 1
  const scaled = raw.map((row) => row.map((s) => s / div))
  const masked = scaled.map((row, i) => row.map((s, j) => (opts.causal && j > i ? -Infinity : s)))
  const weights = masked.map(softmax)
  const output = weights.map((w) =>
    Array.from({ length: D_K }, (_, d) => w.reduce((s, wj, j) => s + wj * v[j][d], 0)),
  )
  return { q, k, v, raw, scaled, masked, weights, output }
}

export function computeAll(x: Matrix, opts: AttentionOptions): Record<HeadId, HeadResult> {
  const out = {} as Record<HeadId, HeadResult>
  for (const h of HEADS) out[h.id] = computeHead(x, h, opts)
  return out
}

/** 全ヘッドの重みの単純平均（各行は合計 1 のまま） */
export function averageWeights(results: HeadResult[]): Matrix {
  const first = results[0].weights
  return first.map((row, i) => row.map((_, j) => results.reduce((s, r) => s + r.weights[i][j], 0) / results.length))
}

export interface HeadStats {
  /** 各行の最大重みの平均 */
  meanMax: number
  /** 各行のエントロピーの平均（nat） */
  meanEntropy: number
}

export function headStats(weights: Matrix): HeadStats {
  const n = weights.length || 1
  return {
    meanMax: weights.reduce((s, r) => s + Math.max(...r), 0) / n,
    meanEntropy: weights.reduce((s, r) => s + entropy(r), 0) / n,
  }
}
