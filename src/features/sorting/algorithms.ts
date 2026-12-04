import type { Localized } from '../../i18n'

export type AlgorithmId = 'bubble' | 'insertion' | 'selection' | 'merge' | 'quick' | 'heap'

export const ALGORITHM_IDS: AlgorithmId[] = ['bubble', 'insertion', 'selection', 'merge', 'quick', 'heap']

export interface SortStep {
  /** この時点の配列のスナップショット */
  array: number[]
  /** 比較中のインデックス */
  compared: number[]
  /** 交換・書き込みされたインデックス */
  written: number[]
  /** 位置が確定している（または整列済み領域の）インデックス */
  sorted: number[]
  /** クイックソートのピボット位置（なければ null） */
  pivot: number | null
  description: Localized
  /** ここまでの累計比較回数 */
  comparisons: number
  /** ここまでの累計書き込み回数（交換は 2 回と数える） */
  writes: number
}

/** ステップを記録しながら配列を操作するための小さなレコーダー */
class Recorder {
  readonly a: number[]
  readonly steps: SortStep[] = []
  readonly sorted = new Set<number>()
  comparisons = 0
  writes = 0
  pivot: number | null = null

  constructor(input: number[]) {
    this.a = [...input]
    this.push([], [], {
      ja: '初期状態です。再生を押すか、コマ送りで進めます。',
      en: 'Initial state. Press play or step forward.',
    })
  }

  private push(compared: number[], written: number[], description: Localized) {
    this.steps.push({
      array: [...this.a],
      compared,
      written,
      sorted: [...this.sorted].sort((x, y) => x - y),
      pivot: this.pivot,
      description,
      comparisons: this.comparisons,
      writes: this.writes,
    })
  }

  /** 比較を 1 回数えて記録する（結果の判定は呼び出し側） */
  compare(indices: number[], description: Localized) {
    this.comparisons++
    this.push(indices, [], description)
  }

  swap(i: number, j: number, description: Localized) {
    const tmp = this.a[i]
    this.a[i] = this.a[j]
    this.a[j] = tmp
    this.writes += 2
    this.push([], [i, j], description)
  }

  set(i: number, value: number, description: Localized) {
    this.a[i] = value
    this.writes++
    this.push([], [i], description)
  }

  markSorted(indices: number[]) {
    for (const i of indices) this.sorted.add(i)
  }

  note(description: Localized) {
    this.push([], [], description)
  }

  finish(): SortStep[] {
    this.pivot = null
    for (let i = 0; i < this.a.length; i++) this.sorted.add(i)
    this.push([], [], {
      ja: 'ソート完了。すべての要素が正しい位置に並びました。',
      en: 'Sorted. Every element is now in its final position.',
    })
    return this.steps
  }
}

function bubble(input: number[]): SortStep[] {
  const r = new Recorder(input)
  const a = r.a
  const n = a.length
  for (let end = n - 1; end > 0; end--) {
    let swapped = false
    for (let j = 0; j < end; j++) {
      r.compare([j, j + 1], {
        ja: `a[${j}]=${a[j]} と a[${j + 1}]=${a[j + 1]} を比べる`,
        en: `Compare a[${j}]=${a[j]} with a[${j + 1}]=${a[j + 1]}`,
      })
      if (a[j] > a[j + 1]) {
        r.swap(j, j + 1, {
          ja: `左の方が大きいので入れ替える`,
          en: `Left is larger, so swap them`,
        })
        swapped = true
      }
    }
    r.markSorted([end])
    if (!swapped) {
      for (let k = 0; k < end; k++) r.markSorted([k])
      r.note({
        ja: 'この周回で交換が起きなかったので、残りは整列済みです。',
        en: 'No swaps in this pass, so the rest is already sorted.',
      })
      break
    }
  }
  return r.finish()
}

function insertion(input: number[]): SortStep[] {
  const r = new Recorder(input)
  const a = r.a
  if (a.length > 0) r.markSorted([0])
  for (let i = 1; i < a.length; i++) {
    let j = i
    while (j > 0) {
      r.compare([j - 1, j], {
        ja: `a[${j - 1}]=${a[j - 1]} と a[${j}]=${a[j]} を比べる`,
        en: `Compare a[${j - 1}]=${a[j - 1]} with a[${j}]=${a[j]}`,
      })
      if (a[j - 1] > a[j]) {
        r.swap(j - 1, j, {
          ja: '左が大きいので、1つ左へずらして挿入位置を探す',
          en: 'Left is larger, so move the element one step left',
        })
        j--
      } else break
    }
    r.markSorted([i])
    r.note({
      ja: `先頭から ${i + 1} 個が整列済みになった`,
      en: `The first ${i + 1} elements are now sorted`,
    })
  }
  return r.finish()
}

function selection(input: number[]): SortStep[] {
  const r = new Recorder(input)
  const a = r.a
  const n = a.length
  for (let i = 0; i < n - 1; i++) {
    let min = i
    for (let j = i + 1; j < n; j++) {
      r.compare([j, min], {
        ja: `a[${j}]=${a[j]} が現在の最小 a[${min}]=${a[min]} より小さいか確認`,
        en: `Is a[${j}]=${a[j]} smaller than the current minimum a[${min}]=${a[min]}?`,
      })
      if (a[j] < a[min]) min = j
    }
    if (min !== i) {
      r.swap(i, min, {
        ja: `最小値 ${a[min]} を位置 ${i} へ移す`,
        en: `Move the minimum ${a[min]} to position ${i}`,
      })
    }
    r.markSorted([i])
    r.note({
      ja: `位置 ${i} が確定`,
      en: `Position ${i} is fixed`,
    })
  }
  return r.finish()
}

function merge(input: number[]): SortStep[] {
  const r = new Recorder(input)
  const a = r.a
  const n = a.length

  const sort = (lo: number, hi: number) => {
    if (hi - lo < 2) return
    const mid = (lo + hi) >> 1
    sort(lo, mid)
    sort(mid, hi)
    const left = a.slice(lo, mid)
    const right = a.slice(mid, hi)
    const isTop = lo === 0 && hi === n
    r.note({
      ja: `[${lo}..${hi - 1}] を左右 2 つの整列済み列として併合する`,
      en: `Merge the two sorted halves of [${lo}..${hi - 1}]`,
    })
    let i = 0
    let j = 0
    let k = lo
    while (i < left.length && j < right.length) {
      r.compare([lo + i, mid + j], {
        ja: `左の先頭 ${left[i]} と右の先頭 ${right[j]} を比べる`,
        en: `Compare left head ${left[i]} with right head ${right[j]}`,
      })
      const takeLeft = left[i] <= right[j]
      const v = takeLeft ? left[i++] : right[j++]
      r.set(k, v, {
        ja: `小さい方の ${v} を位置 ${k} に書き込む`,
        en: `Write the smaller value ${v} to position ${k}`,
      })
      if (isTop) r.markSorted([k])
      k++
    }
    while (i < left.length) {
      const v = left[i++]
      r.set(k, v, { ja: `左の残り ${v} を位置 ${k} に書き込む`, en: `Copy leftover ${v} to position ${k}` })
      if (isTop) r.markSorted([k])
      k++
    }
    while (j < right.length) {
      const v = right[j++]
      r.set(k, v, { ja: `右の残り ${v} を位置 ${k} に書き込む`, en: `Copy leftover ${v} to position ${k}` })
      if (isTop) r.markSorted([k])
      k++
    }
  }
  sort(0, n)
  return r.finish()
}

/** クイックソート（Lomuto 分割、末尾要素をピボットにする） */
function quick(input: number[]): SortStep[] {
  const r = new Recorder(input)
  const a = r.a

  const sort = (lo: number, hi: number) => {
    if (lo > hi) return
    if (lo === hi) {
      r.markSorted([lo])
      return
    }
    r.pivot = hi
    const p = a[hi]
    r.note({
      ja: `[${lo}..${hi}] の末尾 ${p} をピボットに選ぶ`,
      en: `Pick the last element ${p} of [${lo}..${hi}] as the pivot`,
    })
    let i = lo
    for (let j = lo; j < hi; j++) {
      r.compare([j, hi], {
        ja: `a[${j}]=${a[j]} をピボット ${p} と比べる`,
        en: `Compare a[${j}]=${a[j]} with pivot ${p}`,
      })
      if (a[j] < p) {
        if (i !== j) {
          r.swap(i, j, {
            ja: `ピボット未満なので、左側の領域（位置 ${i}）へ入れ替える`,
            en: `Smaller than the pivot, so swap it into the left region (position ${i})`,
          })
        }
        i++
      }
    }
    if (i !== hi) {
      r.swap(i, hi, {
        ja: `ピボットを境目の位置 ${i} へ移す`,
        en: `Move the pivot to the boundary at position ${i}`,
      })
    }
    r.pivot = i
    r.markSorted([i])
    r.note({
      ja: `ピボット ${p} は位置 ${i} で確定。左右を再帰的に処理する`,
      en: `Pivot ${p} is final at position ${i}. Recurse on both sides`,
    })
    r.pivot = null
    sort(lo, i - 1)
    sort(i + 1, hi)
  }
  sort(0, a.length - 1)
  return r.finish()
}

function heap(input: number[]): SortStep[] {
  const r = new Recorder(input)
  const a = r.a
  const n = a.length

  const sift = (start: number, size: number) => {
    let i = start
    for (;;) {
      const l = 2 * i + 1
      const rt = 2 * i + 2
      let largest = i
      if (l < size) {
        r.compare([l, largest], {
          ja: `左の子 a[${l}]=${a[l]} と親 a[${largest}]=${a[largest]} を比べる`,
          en: `Compare left child a[${l}]=${a[l]} with a[${largest}]=${a[largest]}`,
        })
        if (a[l] > a[largest]) largest = l
      }
      if (rt < size) {
        r.compare([rt, largest], {
          ja: `右の子 a[${rt}]=${a[rt]} と a[${largest}]=${a[largest]} を比べる`,
          en: `Compare right child a[${rt}]=${a[rt]} with a[${largest}]=${a[largest]}`,
        })
        if (a[rt] > a[largest]) largest = rt
      }
      if (largest === i) break
      r.swap(i, largest, {
        ja: `子の方が大きいので親と入れ替え、ヒープ条件を保つ`,
        en: `A child is larger, so swap with the parent to keep the heap property`,
      })
      i = largest
    }
  }

  r.note({ ja: '最大ヒープを作る（下の階層から順に整える）', en: 'Build a max-heap (fix subtrees from the bottom up)' })
  for (let i = (n >> 1) - 1; i >= 0; i--) sift(i, n)
  for (let end = n - 1; end > 0; end--) {
    r.swap(0, end, {
      ja: `最大値 ${a[0]} を末尾の位置 ${end} へ移す`,
      en: `Move the maximum ${a[0]} to position ${end}`,
    })
    r.markSorted([end])
    sift(0, end)
  }
  return r.finish()
}

const IMPLEMENTATIONS: Record<AlgorithmId, (input: number[]) => SortStep[]> = {
  bubble,
  insertion,
  selection,
  merge,
  quick,
  heap,
}

/** 全ステップを先に計算して返す。入力は変更しない */
export function runSort(id: AlgorithmId, input: number[]): SortStep[] {
  return IMPLEMENTATIONS[id](input)
}

export type InputPreset = 'shuffle' | 'nearly' | 'reversed'

/** 1..size の値を持つ入力を作る。rng は 0 以上 1 未満を返す関数（テスト用に差し替え可） */
export function makeInput(size: number, preset: InputPreset, rng: () => number = Math.random): number[] {
  const base = Array.from({ length: size }, (_, i) => i + 1)
  if (preset === 'reversed') return base.reverse()
  if (preset === 'nearly') {
    const swaps = Math.max(1, Math.floor(size / 10))
    for (let s = 0; s < swaps; s++) {
      const i = Math.floor(rng() * size)
      const j = Math.min(size - 1, i + 1 + Math.floor(rng() * 3))
      ;[base[i], base[j]] = [base[j], base[i]]
    }
    return base
  }
  for (let i = size - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[base[i], base[j]] = [base[j], base[i]]
  }
  return base
}
