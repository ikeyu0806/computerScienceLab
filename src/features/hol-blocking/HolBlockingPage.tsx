import { useMemo, useState } from 'react'
import { useI18n } from '../../i18n'
import { Button, Panel, Select, Slider } from '../../components/ui'
import { PlaybackControls, useStepper } from '../../components/playback'
import { Explanation } from './Explanation'
import { Lane } from './Lane'
import { buildPackets, simulate, streamLetter, type SimResult } from './simulate'

const LEGEND: { glyph: string; cls: string; ja: string; en: string; hatch?: boolean }[] = [
  { glyph: '→', cls: 'bg-sky-300 dark:bg-sky-600', ja: '送信中（ネットワーク上）', en: 'In flight' },
  { glyph: '✕', cls: 'bg-red-400 dark:bg-red-500', ja: '損失（再送を待つ）', en: 'Lost (awaiting retransmit)' },
  { glyph: 'R', cls: 'bg-amber-300 dark:bg-amber-500', ja: '再送中', en: 'Retransmission in flight' },
  { glyph: '⏸', cls: 'bg-orange-200 dark:bg-orange-900', ja: '到着済みだが配送待ち（ブロック）', en: 'Arrived but blocked (waiting)', hatch: true },
  { glyph: '✓', cls: 'bg-emerald-400 dark:bg-emerald-500', ja: 'アプリへ配送', en: 'Delivered to app' },
]

export default function HolBlockingPage() {
  const { tr, lang } = useI18n()
  const [streams, setStreams] = useState(3)
  const [perStream, setPerStream] = useState(4)
  const [rtt, setRtt] = useState(8)
  const [lostLabels, setLostLabels] = useState<string[]>(['A2'])

  const packets = useMemo(() => buildPackets(streams, perStream), [streams, perStream])
  const lost = useMemo(() => new Set(lostLabels.filter((l) => packets.some((p) => p.label === l))), [lostLabels, packets])

  const { tcp, quic } = useMemo(
    () => ({
      tcp: simulate({ streams, packetsPerStream: perStream, rtt, lost, protocol: 'tcp' }),
      quic: simulate({ streams, packetsPerStream: perStream, rtt, lost, protocol: 'quic' }),
    }),
    [streams, perStream, rtt, lost],
  )
  const totalTicks = Math.max(tcp.snapshots.length, quic.snapshots.length)
  const stepper = useStepper(totalTicks, 4)
  const now = stepper.index

  const toggle = (label: string) =>
    setLostLabels((cur) => (cur.includes(label) ? cur.filter((l) => l !== label) : [...cur, label]))
  const randomLoss = () => {
    const p = packets[Math.floor(Math.random() * packets.length)]
    setLostLabels([p.label])
  }

  const desc = (r: SimResult) => {
    const d = r.snapshots[Math.min(now, r.snapshots.length - 1)].description
    return tr(d)
  }

  const earlier = Array.from({ length: streams }, (_, s) => ({
    s,
    diff: tcp.streamCompletion[s] - quic.streamCompletion[s],
  })).filter((x) => x.diff > 0)

  return (
    <div className="space-y-6">
      <Panel title={tr({ ja: '条件を選ぶ', en: 'Set up the scenario' })}>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Slider label={tr({ ja: 'ストリーム数', en: 'Streams' })} value={streams} min={2} max={4} onChange={setStreams} />
          <Slider
            label={tr({ ja: 'ストリームあたりのパケット数', en: 'Packets per stream' })}
            value={perStream}
            min={3}
            max={6}
            onChange={setPerStream}
          />
          <Select
            label="RTT"
            value={String(rtt)}
            options={[2, 4, 6, 8, 10, 12].map((v) => ({ value: String(v), label: `${v} tick` }))}
            onChange={(v) => setRtt(Number(v))}
          />
          <Button onClick={randomLoss}>{tr({ ja: 'ランダムに 1 つ損失', en: 'Random single loss' })}</Button>
          <Button onClick={() => setLostLabels([])}>{tr({ ja: '損失なし', en: 'No loss' })}</Button>
        </div>
        <div className="mt-4">
          <p className="mb-2 text-sm text-slate-600 dark:text-slate-400">
            {tr({
              ja: '送信順（左から右）。パケットをクリックすると損失をオン・オフできます。',
              en: 'Send order (left to right). Click a packet to toggle whether it is lost.',
            })}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {packets.map((p) => {
              const on = lost.has(p.label)
              return (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(p.label)}
                  title={on ? tr({ ja: '損失する', en: 'Will be lost' }) : tr({ ja: '届く', en: 'Will arrive' })}
                  className={`rounded-md border px-2 py-1 text-xs font-medium tabular-nums ${
                    on
                      ? 'border-red-500 bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {p.label}
                  {on ? ' ✕' : ''}
                </button>
              )
            })}
          </div>
        </div>
      </Panel>

      <Panel>
        <PlaybackControls stepper={stepper} />
        <div className="mt-3 space-y-1 rounded-md bg-slate-50 p-3 text-sm dark:bg-slate-800/60" aria-live="polite">
          <p>
            <span className="font-semibold">tick {now}</span>
          </p>
          <p>
            <span className="font-semibold">TCP: </span>
            {desc(tcp)}
          </p>
          <p>
            <span className="font-semibold">QUIC: </span>
            {desc(quic)}
          </p>
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-slate-300" aria-label={tr({ ja: '凡例', en: 'Legend' })}>
          {LEGEND.map((l) => (
            <li key={l.glyph} className="flex items-center gap-1.5">
              <span
                style={
                  l.hatch
                    ? { backgroundImage: 'repeating-linear-gradient(45deg, #ea580c 0 2px, transparent 2px 5px)' }
                    : undefined
                }
                className={`inline-flex h-4 w-5 items-center justify-center rounded-sm text-[9px] font-bold text-slate-900 dark:text-white ${l.cls}`}
              >
                {l.glyph}
              </span>
              {tr({ ja: l.ja, en: l.en })}
            </li>
          ))}
        </ul>
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        {([
          { id: 'tcp', r: tcp, title: tr({ ja: 'HTTP/2 over TCP（全ストリームで 1 本の順序）', en: 'HTTP/2 over TCP (one order for all streams)' }) },
          { id: 'quic', r: quic, title: tr({ ja: 'HTTP/3 over QUIC（ストリームごとの順序）', en: 'HTTP/3 over QUIC (order per stream)' }) },
        ] as const).map(({ id, r, title }) => (
          <Panel key={id} title={title}>
            <Lane id={id} result={r} index={now} totalTicks={totalTicks} />
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
              {r.streamCompletion.map((c, s) => (
                <div key={s} className="rounded-md border border-slate-200 p-2 dark:border-slate-700">
                  <dt className="text-xs text-slate-500">
                    {tr({ ja: `ストリーム ${streamLetter(s)} 完了`, en: `Stream ${streamLetter(s)} done` })}
                  </dt>
                  <dd className="font-semibold tabular-nums">tick {c}</dd>
                </div>
              ))}
              <div className="col-span-2 rounded-md border border-orange-300 bg-orange-50 p-2 dark:border-orange-800 dark:bg-orange-950/40 sm:col-span-4">
                <dt className="text-xs text-slate-600 dark:text-slate-400">
                  {tr({ ja: 'ブロック時間の合計（到着済みで待ったパケット × tick）', en: 'Total blocked time (packets waiting after arrival × ticks)' })}
                </dt>
                <dd className="font-semibold tabular-nums">{r.totalBlocked}</dd>
              </div>
            </dl>
          </Panel>
        ))}
      </div>

      <Panel title={tr({ ja: '比較', en: 'Comparison' })}>
        <p className="text-sm" aria-live="polite">
          {lost.size === 0
            ? tr({
                ja: '損失がないので、TCP と QUIC はまったく同じ結果になります。パケットをクリックして損失を足してみましょう。',
                en: 'With no loss, TCP and QUIC behave identically. Click a packet above to make it lost.',
              })
            : (() => {
                const parts =
                  earlier.length > 0
                    ? lang === 'ja'
                      ? earlier.map((e) => `ストリーム ${streamLetter(e.s)} は ${e.diff} tick`).join('、') + ' 早く完了します。'
                      : earlier.map((e) => `stream ${streamLetter(e.s)} by ${e.diff} tick(s)`).join(', ') + '.'
                    : ''
                const blocked = tcp.totalBlocked - quic.totalBlocked
                return lang === 'ja'
                  ? `QUIC では ${parts || '完了時刻は同じですが、'}ブロック時間の合計は TCP の ${tcp.totalBlocked} から ${quic.totalBlocked} に（${blocked} 減）。ただし損失したストリーム自身は QUIC でも再送を待ちます。`
                  : `With QUIC, ${earlier.length > 0 ? 'these finish earlier: ' + parts : 'completion times are the same, but'} total blocked time drops from ${tcp.totalBlocked} (TCP) to ${quic.totalBlocked} (${blocked} less). The stream that lost a packet still waits for the retransmission under QUIC.`
              })()}
        </p>
      </Panel>

      <Explanation />
    </div>
  )
}
