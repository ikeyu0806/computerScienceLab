import type { Localized } from '../../i18n'
import type { AlgorithmId } from './algorithms'

export interface AlgorithmInfo {
  name: Localized
  idea: Localized
  best: string
  average: string
  worst: string
  space: string
  stable: boolean
  note: Localized
}

export const ALGORITHM_INFO: Record<AlgorithmId, AlgorithmInfo> = {
  bubble: {
    name: { ja: 'バブルソート', en: 'Bubble sort' },
    idea: {
      ja: '隣り合う 2 つを比べ、逆順なら入れ替える。これを端から端まで繰り返すと、1 周ごとに最大値が末尾へ「泡のように」浮かぶ。交換が 1 度も起きなかった周回があれば、そこで終了できる。',
      en: 'Compare adjacent pairs and swap them if they are out of order. Each pass floats the largest remaining value to the end like a bubble. If a pass makes no swaps, we can stop early.',
    },
    best: 'O(n)',
    average: 'O(n²)',
    worst: 'O(n²)',
    space: 'O(1)',
    stable: true,
    note: {
      ja: '実用ではほぼ使われないが、仕組みが単純で最初に学ぶのに向く。',
      en: 'Rarely used in practice, but simple enough to be a good first algorithm.',
    },
  },
  insertion: {
    name: { ja: '挿入ソート', en: 'Insertion sort' },
    idea: {
      ja: '先頭側に整列済みの領域を持ち、次の要素を適切な位置まで左へずらして挿入する。トランプの手札を並べる動きと同じ。ほぼ整列済みの入力では非常に速い。',
      en: 'Keep a sorted region at the front and slide each next element left into its place, just like sorting a hand of playing cards. Very fast on nearly sorted input.',
    },
    best: 'O(n)',
    average: 'O(n²)',
    worst: 'O(n²)',
    space: 'O(1)',
    stable: true,
    note: {
      ja: '要素数が少ないときは高速なので、標準ライブラリのソートが小さな区間の仕上げに使うことが多い。',
      en: 'Fast for small inputs, so library sorts often use it to finish small ranges.',
    },
  },
  selection: {
    name: { ja: '選択ソート', en: 'Selection sort' },
    idea: {
      ja: '未整列の部分から最小値を探し、先頭の位置と入れ替える。これを繰り返す。比較回数は入力に関係なく一定だが、交換は高々 n − 1 回で済む。',
      en: 'Find the minimum of the unsorted part and swap it to the front, then repeat. The number of comparisons is fixed regardless of input, but there are at most n − 1 swaps.',
    },
    best: 'O(n²)',
    average: 'O(n²)',
    worst: 'O(n²)',
    space: 'O(1)',
    stable: false,
    note: {
      ja: '書き込みコストが高い媒体では、交換回数の少なさが利点になる。',
      en: 'The small number of swaps helps when writes are expensive.',
    },
  },
  merge: {
    name: { ja: 'マージソート', en: 'Merge sort' },
    idea: {
      ja: '配列を半分に分けて、それぞれを再帰的に整列し、整列済みの 2 列を先頭から比べながら 1 本に併合する（分割統治）。入力の並びに関係なく O(n log n) で安定している。',
      en: 'Split the array in half, sort each half recursively, then merge the two sorted halves by comparing their heads (divide and conquer). Always O(n log n), regardless of the input order.',
    },
    best: 'O(n log n)',
    average: 'O(n log n)',
    worst: 'O(n log n)',
    space: 'O(n)',
    stable: true,
    note: {
      ja: '補助配列が必要。安定ソートが欲しい場面や、連結リスト・外部ソートでよく使われる。',
      en: 'Needs an auxiliary buffer. Common when a stable sort is needed, and for linked lists and external sorting.',
    },
  },
  quick: {
    name: { ja: 'クイックソート', en: 'Quick sort' },
    idea: {
      ja: '基準値（ピボット）を 1 つ選び、それより小さい要素を左、大きい要素を右に振り分けるとピボットの位置が確定する。左右を再帰的に同じ処理にかける。ここでは末尾をピボットとする Lomuto 分割を使っている。',
      en: 'Pick a pivot and partition so that smaller elements go left and larger go right; the pivot is then in its final place. Recurse on both sides. This demo uses Lomuto partitioning with the last element as the pivot.',
    },
    best: 'O(n log n)',
    average: 'O(n log n)',
    worst: 'O(n²)',
    space: 'O(log n)',
    stable: false,
    note: {
      ja: '末尾ピボットでは整列済み・逆順の入力が最悪ケースになる。実装ではランダムや中央値でピボットを選んで避ける。',
      en: 'With a last-element pivot, sorted or reversed input is the worst case. Real implementations pick random or median pivots to avoid it.',
    },
  },
  heap: {
    name: { ja: 'ヒープソート', en: 'Heap sort' },
    idea: {
      ja: '配列を二分木とみなして最大ヒープ（親が子より大きい）を作る。根の最大値を末尾へ移して範囲を 1 つ狭め、根を下へ「ふるい落とす」操作を繰り返す。',
      en: 'View the array as a binary tree and build a max-heap (each parent is larger than its children). Swap the root (the maximum) to the end, shrink the range, and sift the new root down. Repeat.',
    },
    best: 'O(n log n)',
    average: 'O(n log n)',
    worst: 'O(n log n)',
    space: 'O(1)',
    stable: false,
    note: {
      ja: '最悪でも O(n log n) かつ追加メモリ不要だが、メモリアクセスが飛び飛びになるため実測ではクイックソートに劣りやすい。',
      en: 'O(n log n) even in the worst case with no extra memory, but scattered memory access usually makes it slower than quick sort in practice.',
    },
  },
}
