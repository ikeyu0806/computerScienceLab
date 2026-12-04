import { useI18n, type Localized } from '../../i18n'
import { summarize, type Group, type Options } from './model'

const L = (ja: string, en: string): Localized => ({ ja, en })

const CONFIGS: { name: Localized; opts: Options }[] = [
  { name: L('TCP + TLS 1.3', 'TCP + TLS 1.3'), opts: { dnsCached: false, http3: false, zeroRtt: false } },
  { name: L('TCP + TLS 1.3 / DNS キャッシュ', 'TCP + TLS 1.3 / DNS cached'), opts: { dnsCached: true, http3: false, zeroRtt: false } },
  { name: L('HTTP/3 / DNS キャッシュ', 'HTTP/3 / DNS cached'), opts: { dnsCached: true, http3: true, zeroRtt: false } },
  { name: L('TLS 0-RTT / DNS キャッシュ', 'TLS 0-RTT / DNS cached'), opts: { dnsCached: true, http3: false, zeroRtt: true } },
  { name: L('HTTP/3 0-RTT / DNS キャッシュ', 'HTTP/3 0-RTT / DNS cached'), opts: { dnsCached: true, http3: true, zeroRtt: true } },
]

const GROUP_STYLE: Record<Group, { bar: string; name: Localized }> = {
  dns: { bar: 'bg-teal-500', name: L('DNS', 'DNS') },
  handshake: { bar: 'bg-indigo-500', name: L('接続確立 (TCP / TLS / QUIC)', 'Connection setup (TCP / TLS / QUIC)') },
  http: { bar: 'bg-pink-500', name: L('HTTP とサブリソース', 'HTTP + subresources') },
}
const GROUPS: Group[] = ['dns', 'handshake', 'http']
const MAX = 8

function same(a: Options, b: Options): boolean {
  return a.dnsCached === b.dnsCached && a.http3 === b.http3 && a.zeroRtt === b.zeroRtt
}

/** 構成ごとの総往復回数（RTT）を積み上げ棒で比べる。現在の設定は強調する */
export function RttBars({ current }: { current: Options }) {
  const { tr } = useI18n()
  const rows = [...CONFIGS]
  const matched = rows.some((r) => same(r.opts, current))
  if (!matched) rows.push({ name: L('現在の設定', 'Current settings'), opts: current })
  return (
    <div>
      <ul className="space-y-2">
        {rows.map((r, i) => {
          const s = summarize(r.opts)
          const active = same(r.opts, current)
          return (
            <li key={i} className="text-xs">
              <div className="mb-0.5 flex justify-between gap-2">
                <span className={active ? 'font-bold text-amber-700 dark:text-amber-300' : 'text-slate-600 dark:text-slate-300'}>
                  {tr(r.name)}
                  {active && ` ◀ ${tr(L('現在', 'current'))}`}
                </span>
                <span className="tabular-nums font-semibold">{s.total} RTT</span>
              </div>
              <div
                className={`flex h-4 overflow-hidden rounded bg-slate-100 dark:bg-slate-800 ${active ? 'ring-2 ring-amber-500' : ''}`}
                role="img"
                aria-label={`${tr(r.name)}: ${s.total} RTT`}
              >
                {GROUPS.map((g) =>
                  s.byGroup[g] > 0 ? (
                    <div
                      key={g}
                      className={`${GROUP_STYLE[g].bar} flex items-center justify-center text-[10px] font-bold text-white`}
                      style={{ width: `${(s.byGroup[g] / MAX) * 100}%` }}
                    >
                      {s.byGroup[g]}
                    </div>
                  ) : null,
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
        {GROUPS.map((g) => (
          <span key={g} className="inline-flex items-center gap-1">
            <span className={`inline-block h-2.5 w-2.5 rounded-sm ${GROUP_STYLE[g].bar}`} />
            {tr(GROUP_STYLE[g].name)}
          </span>
        ))}
      </div>
    </div>
  )
}
