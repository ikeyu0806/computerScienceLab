import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useI18n, type Localized } from '../../i18n'
import { Badge, Container, Panel, Prose } from '../../components/ui'
import { PlaybackControls, useStepper } from '../../components/playback'
import { SequenceDiagram } from '../../components/SequenceDiagram'
import { ACTORS, PHASE_TITLE, buildSteps, type Options } from './model'
import { RttBars } from './RttBars'

const L = (ja: string, en: string): Localized => ({ ja, en })

function Toggle({
  checked,
  onChange,
  children,
  hint,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  children: ReactNode
  hint?: string
}) {
  return (
    <label
      title={hint}
      className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700"
    >
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-indigo-600" />
      {children}
    </label>
  )
}

function RfcLink({ n, children }: { n: number; children: ReactNode }) {
  return (
    <a href={`https://www.rfc-editor.org/rfc/rfc${n}`} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  )
}

export default function WebRequestPage() {
  const { tr } = useI18n()
  const [dnsCached, setDnsCached] = useState(false)
  const [http3, setHttp3] = useState(false)
  const [zeroRtt, setZeroRtt] = useState(false)
  const opts: Options = useMemo(() => ({ dnsCached, http3, zeroRtt }), [dnsCached, http3, zeroRtt])

  const steps = useMemo(() => buildSteps(opts), [opts])
  const stepper = useStepper(steps.length, 3)
  const step = steps[Math.min(stepper.index, steps.length - 1)]

  const messages = useMemo(() => steps.map((s) => s.message), [steps])
  // DNS 関連のアクターは使われていなければ外す
  const actors = useMemo(() => {
    const used = new Set(messages.flatMap((m) => [m.from, m.to]))
    return ACTORS.filter((a) => used.has(a.id))
  }, [messages])
  const serverLabel = http3 ? L('Web サーバー (UDP/QUIC)', 'Web server (UDP/QUIC)') : undefined
  const shownActors = actors.map((a) => (a.id === 'server' && serverLabel ? { ...a, label: serverLabel } : a))

  // 現在のステップが見える位置までスクロール（おおよその比率で）
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scroller.current
    if (!el || steps.length < 2) return
    const ratio = stepper.index / (steps.length - 1)
    el.scrollTo({ top: Math.max(0, ratio * el.scrollHeight - el.clientHeight / 2), behavior: 'smooth' })
  }, [stepper.index, steps.length])

  return (
    <Container className="pb-16">
      <p className="mb-4 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
        {tr(
          L(
            'https://www.example.com/ を開いたとき、DNS 解決・TCP・TLS 1.3・HTTP・レンダリングの間で実際にどんなメッセージが何往復するのかを、1 ステップずつ追います。',
            'Open https://www.example.com/ and see which messages really flow, and how many round trips pass, across DNS, TCP, TLS 1.3, HTTP and rendering, one step at a time.',
          ),
        )}
      </p>

      <Panel className="mb-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Toggle checked={dnsCached} onChange={setDnsCached} hint={tr(L('DNS ステップを省略', 'Skip the DNS steps'))}>
            {tr(L('DNS キャッシュあり', 'DNS cached'))}
          </Toggle>
          <Toggle checked={http3} onChange={setHttp3}>
            {tr(L('HTTP/3 (QUIC)', 'HTTP/3 (QUIC)'))}
          </Toggle>
          <Toggle checked={zeroRtt} onChange={setZeroRtt}>
            {tr(L('TLS 1.3 0-RTT 再開', 'TLS 1.3 0-RTT resumption'))}
          </Toggle>
        </div>
        <PlaybackControls stepper={stepper} />
      </Panel>

      <div className="grid gap-4 lg:grid-cols-5">
        <Panel className="lg:col-span-3" title={tr(L('シーケンス図（メッセージをクリックでジャンプ）', 'Sequence diagram (click a message to jump)'))}>
          <div ref={scroller} className="max-h-[640px] overflow-y-auto">
            <SequenceDiagram actors={shownActors} messages={messages} current={stepper.index} onSelect={stepper.setIndex} />
          </div>
        </Panel>

        <div className="space-y-4 lg:col-span-2">
          <Panel>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Badge>{tr(PHASE_TITLE[step.phaseId])}</Badge>
              <span className="text-xs text-slate-500">
                {tr(L(`ステップ ${stepper.index + 1} / ${steps.length}`, `Step ${stepper.index + 1} / ${steps.length}`))}
              </span>
            </div>
            <h3 className="text-base font-semibold">{tr(step.message.label)}</h3>

            <div className="my-3 flex items-baseline gap-2 rounded-lg bg-indigo-50 px-3 py-2 dark:bg-indigo-950/50">
              <span className="text-xs text-slate-600 dark:text-slate-300">{tr(L('ここまでの往復回数（目安）', 'Round trips so far (approx.)'))}</span>
              <span className="text-2xl font-bold tabular-nums text-indigo-700 dark:text-indigo-300">{step.rtt}</span>
              <span className="text-xs text-slate-500">RTT</span>
              {step.rttDelta > 0 && <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">+{step.rttDelta}</span>}
            </div>

            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{tr(L('中身の例', 'Example contents'))}</h4>
            <pre className="mt-1 max-h-64 overflow-auto rounded-md bg-slate-900 p-3 text-[11px] leading-relaxed text-slate-100">
              <code>{step.code}</code>
            </pre>

            <h4 className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">{tr(L('何をしているか', 'What happens'))}</h4>
            <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{tr(step.what)}</p>
            <h4 className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">{tr(L('なぜ必要か', 'Why it is needed'))}</h4>
            <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{tr(step.why)}</p>
          </Panel>

          <Panel title={tr(L('構成ごとの総往復回数', 'Total round trips by configuration'))}>
            <RttBars current={opts} />
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              {tr(
                L(
                  '1 RTT = 要求と応答 1 組の往復時間（DNS ではリゾルバー ↔ 各 DNS サーバーの往復も 1 とする概算）。実際の遅延は区間ごとに異なります。リゾルバーのキャッシュが空の最悪ケースです。',
                  '1 RTT = one request/response exchange (resolver ↔ each DNS server counts as 1 too, a rough model). Real latencies differ per path. Worst case with a cold resolver cache.',
                ),
              )}
            </p>
          </Panel>
        </div>
      </div>

      <div className="mt-8">
        <Panel title={tr(L('解説', 'Explanation'))}>
          <Prose>
            <h3>{tr(L('1. DNS 解決', '1. DNS resolution'))}</h3>
            <p>
              {tr(
                L(
                  'ブラウザは名前をそのまま使えないので、まず IP アドレスを調べます。リゾルバーがルート → .com TLD → 権威サーバーと委任をたどり、結果を TTL の間キャッシュします。仕様は ',
                  'Browsers need an IP address, not a name. The resolver follows delegations from the root to the .com TLD to the authoritative server and caches the result for its TTL. Specified in ',
                ),
              )}
              <RfcLink n={1034}>RFC 1034</RfcLink> / <RfcLink n={1035}>RFC 1035</RfcLink>.
            </p>
            <h3>{tr(L('2. TCP 3ウェイハンドシェイク', '2. TCP three-way handshake'))}</h3>
            <p>
              {tr(
                L(
                  'SYN → SYN-ACK → ACK で双方の初期シーケンス番号を交換し、信頼できるバイトストリームを作ります。確立まで 1 RTT かかります。仕様は ',
                  'SYN → SYN-ACK → ACK exchanges initial sequence numbers and sets up a reliable byte stream, taking 1 RTT. Specified in ',
                ),
              )}
              <RfcLink n={9293}>RFC 9293</RfcLink>.
            </p>
            <h3>{tr(L('3. TLS 1.3 ハンドシェイク', '3. TLS 1.3 handshake'))}</h3>
            <p>
              {tr(
                L(
                  'ClientHello に key_share と supported_versions を載せ、サーバーは ServerHello 以降を暗号化して証明書と署名を返します。TLS 1.2 の 2 RTT に対し 1 RTT で終わります。過去の接続のセッションチケットがあれば 0-RTT でデータを送れますが、リプレイ攻撃のリスクがあるため冪等なリクエストに限ります。仕様は ',
                  'The ClientHello carries key_share and supported_versions; the server encrypts everything after ServerHello and returns its certificate and signature. It takes 1 RTT versus 2 for TLS 1.2. With a session ticket from an earlier connection, 0-RTT data is possible but replayable, so keep it to idempotent requests. Specified in ',
                ),
              )}
              <RfcLink n={8446}>RFC 8446</RfcLink>.
            </p>
            <h3>{tr(L('4. HTTP リクエスト / レスポンス', '4. HTTP request / response'))}</h3>
            <p>
              {tr(
                L(
                  'メソッド・パス・ヘッダ・ステータスなどの意味（セマンティクス）は HTTP のバージョンによらず共通です。HTTP/1.1 はテキスト形式、HTTP/2 は 1 つの TCP 接続上で多重化するバイナリ形式、HTTP/3 は QUIC 上で動き、TCP のヘッドオブライン・ブロッキングを避けます。QUIC は UDP 上で TLS 1.3 を統合しているので、接続確立と暗号化の鍵合意が 1 RTT で済みます。仕様は ',
                  'The semantics (methods, paths, headers, status codes) are the same across versions. HTTP/1.1 is text; HTTP/2 multiplexes binary frames over one TCP connection; HTTP/3 runs over QUIC and avoids TCP head-of-line blocking. QUIC integrates TLS 1.3 on UDP, so connection setup and key agreement complete in 1 RTT. Specified in ',
                ),
              )}
              <RfcLink n={9110}>RFC 9110</RfcLink>, <RfcLink n={9113}>RFC 9113</RfcLink>, <RfcLink n={9114}>RFC 9114</RfcLink>, <RfcLink n={9000}>RFC 9000</RfcLink>.
            </p>
            <h3>{tr(L('5. レンダリング', '5. Rendering'))}</h3>
            <p>
              {tr(
                L(
                  'HTML から DOM、CSS から CSSOM を作り、合わせてレンダーツリー → レイアウト → 描画 → 合成を行います。CSS は描画をブロックし、JS は DOM 構築をブロックし得るため、サブリソースの取得（追加の往復）が表示速度に直結します。',
                  'The HTML becomes the DOM and the CSS the CSSOM; together they form the render tree, then layout, paint and compositing. CSS blocks rendering and JS can block DOM construction, so fetching subresources (extra round trips) directly affects how fast the page appears.',
                ),
              )}
            </p>
          </Prose>
        </Panel>
      </div>
    </Container>
  )
}
