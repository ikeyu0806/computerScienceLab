import { useMemo, useState } from 'react'
import { useI18n } from '../../i18n'
import { Button, Panel, Prose } from '../../components/ui'
import { useStepper } from '../../components/playback'
import { DPPlayer } from './DPTable'
import { FibonacciLab } from './FibonacciLab'
import { editDistanceDP, knapsackDP, lcsDP, type EditOp, type Item } from './dp'

type Tab = 'knapsack' | 'edit' | 'lcs' | 'fib'

const MAX_ITEMS = 6
const MAX_CAP = 20
const MAX_LEN = 10

const inputCls =
  'rounded-md border border-slate-300 bg-white px-2 py-1 text-sm dark:border-slate-700 dark:bg-slate-900'

function clampInt(raw: string, min: number, max: number): number {
  const v = Math.floor(Number(raw))
  if (!Number.isFinite(v)) return min
  return Math.max(min, Math.min(max, v))
}

function KnapsackLab() {
  const { tr } = useI18n()
  const [items, setItems] = useState<Item[]>([
    { weight: 1, value: 1 },
    { weight: 3, value: 4 },
    { weight: 4, value: 5 },
    { weight: 5, value: 7 },
  ])
  const [cap, setCap] = useState(7)
  const result = useMemo(() => knapsackDP(items, cap), [items, cap])
  const stepper = useStepper(result.steps.length, 6)
  const update = (i: number, patch: Partial<Item>) => setItems((a) => a.map((it, k) => (k === i ? { ...it, ...patch } : it)))
  const finished = stepper.index >= stepper.last
  const active = result.steps[Math.min(stepper.index, stepper.last)]

  return (
    <div className="space-y-4">
      <Panel title={tr({ ja: '入力：品物と容量', en: 'Input: items and capacity' })}>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <label className="text-sm">
            <span className="mr-2 text-slate-600 dark:text-slate-400">{tr({ ja: `容量 (1〜${MAX_CAP})`, en: `Capacity (1–${MAX_CAP})` })}</span>
            <input type="number" min={1} max={MAX_CAP} value={cap} onChange={(e) => setCap(clampInt(e.target.value, 1, MAX_CAP))} className={`${inputCls} w-20`} />
          </label>
          <Button disabled={items.length >= MAX_ITEMS} onClick={() => setItems((a) => [...a, { weight: 2, value: 3 }])}>
            {tr({ ja: '品物を追加', en: 'Add item' })}
          </Button>
          <Button onClick={() => setItems([{ weight: 1, value: 1 }, { weight: 3, value: 4 }, { weight: 4, value: 5 }, { weight: 5, value: 7 }])}>
            {tr({ ja: '例に戻す', en: 'Reset example' })}
          </Button>
        </div>
        <ul className="mt-3 space-y-2">
          {items.map((it, i) => (
            <li key={i} className="flex flex-wrap items-center gap-3 text-sm">
              <span className="w-16 font-medium">{tr({ ja: `品物 ${i + 1}`, en: `Item ${i + 1}` })}</span>
              <label>
                <span className="mr-1 text-slate-600 dark:text-slate-400">{tr({ ja: '重さ', en: 'Weight' })}</span>
                <input type="number" min={1} max={MAX_CAP} value={it.weight} onChange={(e) => update(i, { weight: clampInt(e.target.value, 1, MAX_CAP) })} className={`${inputCls} w-16`} />
              </label>
              <label>
                <span className="mr-1 text-slate-600 dark:text-slate-400">{tr({ ja: '価値', en: 'Value' })}</span>
                <input type="number" min={0} max={99} value={it.value} onChange={(e) => update(i, { value: clampInt(e.target.value, 0, 99) })} className={`${inputCls} w-16`} />
              </label>
              <Button disabled={items.length <= 1} onClick={() => setItems((a) => a.filter((_, k) => k !== i))} ariaLabel={tr({ ja: `品物 ${i + 1} を削除`, en: `Remove item ${i + 1}` })}>
                {tr({ ja: '削除', en: 'Remove' })}
              </Button>
              {finished && active.chosen.includes(i) && (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
                  ✓ {tr({ ja: '選ばれた', en: 'chosen' })}
                </span>
              )}
            </li>
          ))}
        </ul>
      </Panel>
      <DPPlayer
        result={result}
        stepper={stepper}
        caption={tr({
          ja: '行 = 使える品物（先頭から i 個）、列 = 容量 w、セル = その条件での最大価値。行ラベルの w は重さ、v は価値。',
          en: 'Rows = first i items allowed, columns = capacity w, cell = best value. In row labels, w is weight and v is value.',
        })}
      />
      <p className="text-sm text-slate-600 dark:text-slate-400" aria-live="polite">
        {finished
          ? tr({
              ja: `最大価値は ${result.value}。選んだ品物: ${result.chosen.length ? result.chosen.map((k) => k + 1).join(', ') : 'なし'}`,
              en: `Maximum value: ${result.value}. Chosen items: ${result.chosen.length ? result.chosen.map((k) => k + 1).join(', ') : 'none'}`,
            })
          : tr({ ja: '最後まで再生すると、選ばれた品物が表示されます。', en: 'Play to the end to see which items were chosen.' })}
      </p>
    </div>
  )
}

function opText(op: EditOp, tr: <T>(v: { ja: T; en: T }) => T): string {
  switch (op.kind) {
    case 'match':
      return tr({ ja: `${op.a}: 一致`, en: `${op.a}: keep` })
    case 'sub':
      return tr({ ja: `${op.a}→${op.b}: 置換`, en: `${op.a}→${op.b}: substitute` })
    case 'del':
      return tr({ ja: `${op.a}: 削除`, en: `${op.a}: delete` })
    case 'ins':
      return tr({ ja: `${op.b}: 挿入`, en: `${op.b}: insert` })
  }
}

function StringLab({ kind }: { kind: 'edit' | 'lcs' }) {
  const { tr } = useI18n()
  const [a, setA] = useState(kind === 'edit' ? 'kitten' : 'ABCBDAB')
  const [b, setB] = useState(kind === 'edit' ? 'sitting' : 'BDCABA')
  const result = useMemo(() => (kind === 'edit' ? editDistanceDP(a, b) : lcsDP(a, b)), [kind, a, b])
  const stepper = useStepper(result.steps.length, 6)
  const finished = stepper.index >= stepper.last
  const limit = (s: string) => Array.from(s).slice(0, MAX_LEN).join('')

  return (
    <div className="space-y-4">
      <Panel title={tr({ ja: `入力：2つの文字列（各${MAX_LEN}文字まで）`, en: `Input: two strings (up to ${MAX_LEN} characters each)` })}>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label>
            <span className="mr-2 text-slate-600 dark:text-slate-400">{tr({ ja: '文字列 A（行）', en: 'String A (rows)' })}</span>
            <input value={a} onChange={(e) => setA(limit(e.target.value))} className={`${inputCls} w-36 font-mono`} />
          </label>
          <label>
            <span className="mr-2 text-slate-600 dark:text-slate-400">{tr({ ja: '文字列 B（列）', en: 'String B (columns)' })}</span>
            <input value={b} onChange={(e) => setB(limit(e.target.value))} className={`${inputCls} w-36 font-mono`} />
          </label>
          <Button
            onClick={() => {
              setA(kind === 'edit' ? 'kitten' : 'ABCBDAB')
              setB(kind === 'edit' ? 'sitting' : 'BDCABA')
            }}
          >
            {tr({ ja: '例に戻す', en: 'Reset example' })}
          </Button>
        </div>
      </Panel>
      <DPPlayer result={result} stepper={stepper} />
      <p className="text-sm text-slate-600 dark:text-slate-400" aria-live="polite">
        {!finished
          ? tr({ ja: '最後まで再生すると結果が表示されます。', en: 'Play to the end to see the result.' })
          : kind === 'edit'
            ? tr({
                ja: `編集距離は ${result.value}。操作列: ${result.ops.map((o) => opText(o, tr)).join(' / ') || '（なし）'}`,
                en: `Edit distance is ${result.value}. Operations: ${result.ops.map((o) => opText(o, tr)).join(' / ') || '(none)'}`,
              })
            : tr({
                ja: `最長共通部分列の長さは ${result.value}${result.value > 0 ? `（"${result.subsequence}"）` : ''}`,
                en: `LCS length is ${result.value}${result.value > 0 ? ` ("${result.subsequence}")` : ''}`,
              })}
      </p>
    </div>
  )
}

export default function DynamicProgrammingPage() {
  const { tr } = useI18n()
  const [tab, setTab] = useState<Tab>('knapsack')
  const tabs: { id: Tab; label: string }[] = [
    { id: 'knapsack', label: tr({ ja: '0/1 ナップサック', en: '0/1 Knapsack' }) },
    { id: 'edit', label: tr({ ja: '編集距離', en: 'Edit distance' }) },
    { id: 'lcs', label: tr({ ja: '最長共通部分列', en: 'Longest common subsequence' }) },
    { id: 'fib', label: tr({ ja: 'フィボナッチ（メモ化）', en: 'Fibonacci (memoisation)' }) },
  ]

  return (
    <div className="space-y-6">
      <div role="tablist" className="flex flex-wrap gap-2">
        {tabs.map((x) => (
          <button
            key={x.id}
            role="tab"
            type="button"
            aria-selected={tab === x.id}
            onClick={() => setTab(x.id)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              tab === x.id
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {x.label}
          </button>
        ))}
      </div>

      {tab === 'knapsack' && <KnapsackLab />}
      {tab === 'edit' && <StringLab kind="edit" />}
      {tab === 'lcs' && <StringLab kind="lcs" />}
      {tab === 'fib' && <FibonacciLab />}

      <Panel title={tr({ ja: '解説', en: 'Explanation' })}>
        <Prose>
          {tr({
            ja: (
              <>
                <h3>動的計画法とは</h3>
                <p>
                  大きな問題を小さな部分問題に分け、<strong>各部分問題を1回だけ解いて答えを表に記録し、使い回す</strong>手法です。使える条件は2つあります。
                </p>
                <ul>
                  <li>
                    <strong>重複する部分問題</strong>：同じ部分問題が何度も現れる（fib(5) の木に fib(2) が何回も出てくる、など）。
                  </li>
                  <li>
                    <strong>最適部分構造</strong>：全体の最適解が、部分問題の最適解から組み立てられる。
                  </li>
                </ul>
                <h3>漸化式</h3>
                <ul>
                  <li>
                    ナップサック：dp[i][w] = max(dp[i-1][w], dp[i-1][w-重さ] + 価値)。品物 i を「入れない」か「入れる」かの2択です。
                  </li>
                  <li>
                    編集距離：文字が一致すれば dp[i-1][j-1]、違えば 1 + min(削除, 挿入, 置換)。
                  </li>
                  <li>
                    最長共通部分列：一致すれば dp[i-1][j-1] + 1、違えば max(上, 左)。
                  </li>
                </ul>
                <p>
                  テーブルを埋め終えたら、右下のセルから「どの選択でその値になったか」をたどる（トレースバック）と、値だけでなく最適解そのもの（選んだ品物、編集操作、共通部分列）が復元できます。
                </p>
                <h3>トップダウン（メモ化）とボトムアップ（表）</h3>
                <p>
                  <strong>トップダウン</strong>は、再帰で書いた素朴な解法に「計算済みなら表を返す」というメモを足したものです。必要な部分問題だけ計算し、書き方が自然です。
                  <strong>ボトムアップ</strong>は、小さい部分問題から順にループでテーブルを埋めます。このページのテーブルはこちらです。再帰のオーバーヘッドがなく、メモリも節約しやすい（直前の行だけ持てばよい場合がある）のが利点です。
                </p>
                <h3>計算量</h3>
                <p>
                  ナップサックは品物数 n、容量 W として O(nW)（W の値に比例するので擬多項式時間）。編集距離と LCS は文字列の長さ m, n として O(mn) の時間と、テーブルの
                  O(mn) の領域です。素朴な再帰のフィボナッチが O(2ⁿ) になるのに対し、メモ化すれば各 n を1回だけ計算するので O(n) になります。
                </p>
              </>
            ),
            en: (
              <>
                <h3>What is dynamic programming?</h3>
                <p>
                  It splits a problem into smaller subproblems and <strong>solves each subproblem only once, storing the answer in a table for reuse</strong>.
                  Two properties make it applicable:
                </p>
                <ul>
                  <li>
                    <strong>Overlapping subproblems</strong>: the same subproblem shows up again and again (fib(2) appears many times in the tree for fib(5)).
                  </li>
                  <li>
                    <strong>Optimal substructure</strong>: an optimal solution is built from optimal solutions to its subproblems.
                  </li>
                </ul>
                <h3>The recurrences</h3>
                <ul>
                  <li>
                    Knapsack: dp[i][w] = max(dp[i-1][w], dp[i-1][w-weight] + value). Item i is either skipped or taken.
                  </li>
                  <li>
                    Edit distance: dp[i-1][j-1] if the characters match, otherwise 1 + min(delete, insert, substitute).
                  </li>
                  <li>
                    LCS: dp[i-1][j-1] + 1 on a match, otherwise max(up, left).
                  </li>
                </ul>
                <p>
                  Once the table is full, walking back from the bottom-right cell and asking which choice produced each value (the traceback) recovers not just
                  the optimum but the solution itself: the chosen items, the edit operations or the common subsequence.
                </p>
                <h3>Top-down memoisation vs bottom-up tabulation</h3>
                <p>
                  <strong>Top-down</strong> takes the naive recursive solution and adds a cache: return the stored answer if there is one. It computes only the
                  subproblems that are actually needed and reads naturally. <strong>Bottom-up</strong> fills the table with loops, smallest subproblems first. The
                  tables on this page are bottom-up. It avoids recursion overhead and can often save memory (sometimes only the previous row is needed).
                </p>
                <h3>Complexity</h3>
                <p>
                  Knapsack with n items and capacity W takes O(nW), which is pseudo-polynomial because it depends on the value of W. Edit distance and LCS on
                  strings of length m and n take O(mn) time and O(mn) space for the table. Naive Fibonacci is O(2ⁿ); with memoisation each n is computed once,
                  giving O(n).
                </p>
              </>
            ),
          })}
        </Prose>
      </Panel>
    </div>
  )
}
