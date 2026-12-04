import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { useI18n } from '../../i18n'
import { Panel } from '../../components/ui'
import { ALGORITHM_IDS, type SortStep } from './algorithms'
import { ALGORITHM_INFO } from './info'

/** 全アルゴリズムを同じ入力で走らせたときの、比較回数と書き込み回数を並べる */
export function RaceChart({ results }: { results: Record<(typeof ALGORITHM_IDS)[number], SortStep[]> }) {
  const { tr } = useI18n()
  const data = ALGORITHM_IDS.map((id) => {
    const last = results[id][results[id].length - 1]
    return { id, name: tr(ALGORITHM_INFO[id].name), comparisons: last.comparisons, writes: last.writes }
  })
  const comparisonsLabel = tr({ ja: '比較回数', en: 'Comparisons' })
  const writesLabel = tr({ ja: '書き込み回数', en: 'Writes' })

  return (
    <Panel title={tr({ ja: '同じ入力で全アルゴリズムを比較', en: 'Race: all algorithms on the same input' })}>
      <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
        {tr({
          ja: '上の入力をそのまま 6 つのアルゴリズムに渡したときの、最後までに要した回数です。入力の種類（ほぼ整列済み・逆順など）を変えると順位が入れ替わります。',
          en: 'The total counts when the exact same input above is given to all six algorithms. Switch the input preset (nearly sorted, reversed...) and watch the ranking change.',
        })}
      </p>
      <div className="h-72 w-full text-slate-600 dark:text-slate-300">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.2} />
            <XAxis dataKey="name" tick={{ fill: 'currentColor', fontSize: 12 }} interval={0} />
            <YAxis tick={{ fill: 'currentColor', fontSize: 12 }} width={44} />
            <Legend />
            <Bar dataKey="comparisons" name={comparisonsLabel} fill="#6366f1" isAnimationActive={false} />
            <Bar dataKey="writes" name={writesLabel} fill="#f59e0b" isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-slate-500">
            <tr>
              <th className="py-1 pr-4 font-medium">{tr({ ja: 'アルゴリズム', en: 'Algorithm' })}</th>
              <th className="py-1 pr-4 text-right font-medium">{comparisonsLabel}</th>
              <th className="py-1 text-right font-medium">{writesLabel}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.id} className="border-t border-slate-200 dark:border-slate-800">
                <td className="py-1 pr-4">{d.name}</td>
                <td className="py-1 pr-4 text-right tabular-nums">{d.comparisons.toLocaleString()}</td>
                <td className="py-1 text-right tabular-nums">{d.writes.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}
