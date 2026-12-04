import { useMemo, useState } from 'react'
import { useI18n, type Localized } from '../../i18n'
import { Badge, Container, Panel, Prose } from '../../components/ui'
import { PlaybackControls, useStepper } from '../../components/playback'
import { Encapsulation, type LayerModel } from './Encapsulation'
import { PacketScene } from './Scene'
import { DNS_NODE, NODES, buildSteps, fieldRows } from './model'

const L = (ja: string, en: string): Localized => ({ ja, en })

const LAYER_COLOR: Record<'eth' | 'ip' | 'tcp', string> = {
  eth: 'bg-pink-500',
  ip: 'bg-sky-500',
  tcp: 'bg-emerald-500',
}
const LAYER_NAME: Record<'eth' | 'ip' | 'tcp', Localized> = {
  eth: L('Ethernet', 'Ethernet'),
  ip: L('IP', 'IP'),
  tcp: L('TCP', 'TCP'),
}

export default function PacketJourneyPage() {
  const { tr } = useI18n()
  const steps = useMemo(() => buildSteps(), [])
  const stepper = useStepper(steps.length, 3)
  const [model, setModel] = useState<LayerModel>('osi')

  const step = steps[stepper.index]
  const prev = steps[Math.max(0, stepper.index - 1)]
  const rows = fieldRows(step.inH, step.outH)
  const shown = step.outH ?? step.inH
  const ttl = shown ? shown.ip.ttl : 0

  const packetCaption = shown ? `TTL ${ttl}\n${shown.ip.src}` : ''

  return (
    <Container className="pb-16">
      <p className="mb-4 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
        {tr(
          L(
            'PC から Web サーバーへ届く HTTP リクエストを1ホップずつ追います。IP アドレスは（NAT を除いて）最後まで変わらず、MAC アドレスはリンクごとに書き換わり、TTL は1ホップごとに減っていきます。',
            'Follow one HTTP request from your PC to a web server hop by hop. IP addresses stay the same end to end (except at NAT), MAC addresses are rewritten on every link, and TTL drops at every router.',
          ),
        )}
      </p>

      <Panel className="mb-4">
        <PlaybackControls stepper={stepper} showSpeed />
      </Panel>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          className="lg:col-span-2"
          title={tr(L('3D ネットワーク図（ドラッグで回転）', '3D network map (drag to rotate)'))}
        >
          <div className="h-[380px] overflow-hidden rounded-lg bg-gradient-to-b from-slate-100 to-slate-200 sm:h-[460px] dark:from-slate-900 dark:to-slate-950">
            <PacketScene nodeIndex={step.node} prevNodeIndex={prev.node} packetCaption={packetCaption} />
          </div>
          <ol className="mt-3 grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
            {NODES.map((n, i) => (
              <li key={n.id} className={i === step.node ? 'font-semibold text-amber-700 dark:text-amber-300' : 'text-slate-600 dark:text-slate-300'}>
                {i + 1}. {tr(n.label)} <span className="font-mono text-slate-500 dark:text-slate-400">{tr(n.sub)}</span>
              </li>
            ))}
            <li className="text-slate-600 dark:text-slate-300">
              {tr(DNS_NODE.label)} <span className="font-mono text-slate-500 dark:text-slate-400">{tr(DNS_NODE.sub)}</span>
            </li>
          </ol>
          <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{tr(L('黄色の光る箱 = パケット', 'Glowing yellow box = the packet'))}</span>
            <span>·</span>
            <span>{tr(L('橙の線 = いま通ったリンク', 'Orange line = link just traversed'))}</span>
            <span>·</span>
            <span>{tr(L('破線 = DNS リゾルバーへの参考接続', 'Dashed line = reference link to the DNS resolver'))}</span>
          </div>
        </Panel>

        <Panel title={tr(L(`ステップ ${stepper.index + 1} / ${steps.length}`, `Step ${stepper.index + 1} / ${steps.length}`))}>
          <h3 className="text-base font-semibold">{tr(step.title)}</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{tr(step.body)}</p>
          {step.bullets.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-400">
              {step.bullets.map((b, i) => (
                <li key={i}>{tr(b)}</li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title={tr(L('ヘッダインスペクター', 'Header inspector'))}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <th className="py-1 pr-2 font-medium">{tr(L('層', 'Layer'))}</th>
                  <th className="py-1 pr-2 font-medium">{tr(L('フィールド', 'Field'))}</th>
                  <th className="py-1 pr-2 font-medium">{tr(L('受信時', 'Incoming'))}</th>
                  <th className="py-1 font-medium">{tr(L('送信時', 'Outgoing'))}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.key}
                    className={`border-b border-slate-100 dark:border-slate-800 ${
                      r.changed ? 'bg-amber-50 dark:bg-amber-950/40' : ''
                    }`}
                  >
                    <td className="py-1 pr-2">
                      <span className="inline-flex items-center gap-1">
                        <span className={`inline-block h-2 w-2 rounded-full ${LAYER_COLOR[r.layer]}`} aria-hidden />
                        {tr(LAYER_NAME[r.layer])}
                      </span>
                    </td>
                    <td className="py-1 pr-2 text-slate-600 dark:text-slate-300">{tr(r.label)}</td>
                    <td className="py-1 pr-2 font-mono">{r.inV ?? '—'}</td>
                    <td className={`py-1 font-mono ${r.changed ? 'font-bold text-amber-700 dark:text-amber-300' : ''}`}>
                      {r.outV ?? '—'}
                      {r.changed && <span className="ml-1">◀ {tr(L('変化', 'changed'))}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {tr(
              L(
                'アドレスは例示用: 192.168.x.x は RFC 1918 のプライベート、198.51.100.0/24 と 203.0.113.0/24 は RFC 5737 のドキュメント用。MAC は架空の値です。',
                'Example addresses: 192.168.x.x is RFC 1918 private space; 198.51.100.0/24 and 203.0.113.0/24 are RFC 5737 documentation ranges. MACs are made up.',
              ),
            )}
          </p>
        </Panel>

        <Panel title={tr(L('カプセル化・デカプセル化', 'Encapsulation / decapsulation'))}>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-slate-600 dark:text-slate-400">{tr(L('階層モデル', 'Layer model'))}</span>
            {(['osi', 'tcpip'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModel(m)}
                aria-pressed={model === m}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                  model === m
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                {m === 'osi' ? tr(L('OSI 参照モデル', 'OSI model')) : tr(L('TCP/IP モデル', 'TCP/IP model'))}
              </button>
            ))}
            <Badge>{tr(L('黄色 = このステップで書き換わった値', 'Amber = changed in this step'))}</Badge>
          </div>
          <Encapsulation step={step} stepIndex={stepper.index} model={model} />
        </Panel>
      </div>

      <div className="mt-8">
        <Panel title={tr(L('解説', 'Explanation'))}>
          <Prose>
            <h3>{tr(L('階層とカプセル化', 'Layers and encapsulation'))}</h3>
            <p>
              {tr(
                L(
                  '通信の仕組みは階層に分けて考えます。アプリケーション層の HTTP データを、トランスポート層（TCP）がポート番号とシーケンス番号を付けたセグメントに包み、ネットワーク層（IP）が送信元・宛先 IP アドレスと TTL を付けたパケットに包み、リンク層（Ethernet）が MAC アドレスを付けたフレームに包みます。受信側は逆順にヘッダを外していきます。各層は自分のヘッダだけを読み書きし、中身の意味は気にしません。OSI 参照モデルは 7 層、実際のインターネットを説明する TCP/IP モデルは 4 層で、OSI の L5〜L7 が TCP/IP ではアプリケーション層にまとまります。',
                  'Communication is organized in layers. The transport layer (TCP) wraps application data (HTTP) in a segment with port and sequence numbers; the network layer (IP) wraps that in a packet with source/destination IP addresses and a TTL; the link layer (Ethernet) wraps that in a frame with MAC addresses. The receiver peels the headers off in reverse. Each layer reads and writes only its own header and ignores what is inside. The OSI model has seven layers; the TCP/IP model that describes the Internet has four, folding OSI L5-L7 into one application layer.',
                ),
              )}
            </p>
            <h3>{tr(L('ルーティングとスイッチング', 'Routing vs switching'))}</h3>
            <p>
              {tr(
                L(
                  'スイッチ（L2）は同じネットワーク内で、宛先 MAC アドレスを見てフレームを転送します。ルーター（L3）は異なるネットワーク同士をつなぎ、宛先 IP アドレスと経路表（最長一致）で次のホップを決めます。ISP や企業の内部では OSPF などの IGP、AS 間では BGP が経路を交換します。',
                  'A switch (L2) forwards frames within one network by destination MAC address. A router (L3) connects different networks and picks the next hop from the destination IP address using its routing table (longest prefix match). Routes are exchanged by IGPs such as OSPF inside an AS and by BGP between ASes.',
                ),
              )}
            </p>
            <h3>NAT</h3>
            <p>
              {tr(
                L(
                  '家庭内のプライベートアドレス（RFC 1918）はインターネット上でルーティングされません。そこで自宅ルーターが、送信元アドレスとポートをルーター自身のグローバルアドレスと別のポートに書き換え、対応表（変換表）に記録します。戻ってきたパケットは表を引いて元の宛先に書き戻します。1 つのグローバルアドレスを多数の端末で共有できる一方、外から内への接続を始めにくいという副作用があります。',
                  'Private addresses (RFC 1918) are not routed on the Internet. The home router rewrites the source address and port to its own public address and a different port, and records the pair in a translation table; returning packets are looked up and rewritten back. One public address can be shared by many devices, with the side effect that connections are hard to start from outside.',
                ),
              )}
            </p>
            <h3>TTL</h3>
            <p>
              {tr(
                L(
                  'IPv4 の TTL（IPv6 では Hop Limit）は、ルーティングループでパケットが永遠に回り続けないための安全弁です。ルーターは転送のたびに 1 減らし、0 になったら破棄して ICMP Time Exceeded を返します。traceroute は TTL を 1, 2, 3 … と増やして送り、返ってくる ICMP から経路上のルーターを割り出します。',
                  'The IPv4 TTL (Hop Limit in IPv6) stops packets from circling forever in a routing loop. Each router decrements it, and at 0 the packet is dropped and an ICMP Time Exceeded is returned. traceroute sends probes with TTL 1, 2, 3 … and uses the ICMP replies to discover the routers on the path.',
                ),
              )}
            </p>
            <h3>{tr(L('なぜ MAC は変わるのに IP は変わらないのか', 'Why MAC changes but IP does not'))}</h3>
            <p>
              {tr(
                L(
                  'MAC アドレスは「同じリンク（同一ブロードキャストドメイン）の中で、誰に渡すか」を示す、そのリンク限りの住所です。ルーターを越えると別のリンクになるので、ルーターは受信フレームを外して、次のリンク用の送信元・宛先 MAC で包み直します。一方 IP アドレスは「最終的に誰に届けるか」を示すエンドツーエンドの住所なので、途中で書き換える必要がありません。例外は NAT のように、アドレス空間の境界で意図的に書き換える装置です。',
                  'A MAC address says whom to hand the frame to on this one link (broadcast domain), so it is meaningful only locally. Past a router the link is different, so the router discards the received frame and re-wraps the packet with the MAC addresses for the next link. An IP address says who the packet is finally for, so it needs no rewriting en route; NAT, which deliberately translates at an address-space boundary, is the exception.',
                ),
              )}
            </p>
          </Prose>
        </Panel>
      </div>
    </Container>
  )
}
