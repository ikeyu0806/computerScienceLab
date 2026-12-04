import type { Localized } from '../../i18n'

const L = (ja: string, en: string): Localized => ({ ja, en })

/** 例示用アドレス。IP は RFC 1918（プライベート）と RFC 5737（ドキュメント用）、MAC はローカル管理アドレス */
const PC_IP = '192.168.1.23'
const NAT_IP = '198.51.100.7'
const SRV_IP = '203.0.113.10'
const MAC = {
  pc: '02:00:00:aa:00:01',
  homeLan: '02:00:00:bb:00:01',
  homeWan: '02:00:00:bb:00:02',
  ispA: '02:00:00:cc:00:01',
  ispB: '02:00:00:cc:00:02',
  ixpA: '02:00:00:dd:00:01',
  ixpB: '02:00:00:dd:00:02',
  dcA: '02:00:00:ee:00:01',
  dcB: '02:00:00:ee:00:02',
  srv: '02:00:00:ff:00:01',
}

export interface Headers {
  eth: { src: string; dst: string }
  ip: { src: string; dst: string; ttl: number }
  tcp: { sport: number; dport: number; seq: number; ack: number; flags: string }
  payload: string
}

const REQ_PAYLOAD = 'GET / HTTP/1.1\\r\\nHost: www.example.com\\r\\n\\r\\n'
const RES_PAYLOAD = 'HTTP/1.1 200 OK\\r\\nContent-Type: text/html\\r\\n...'

function req(
  eth: [string, string],
  ip: [string, string, number],
  sport: number,
): Headers {
  return {
    eth: { src: eth[0], dst: eth[1] },
    ip: { src: ip[0], dst: ip[1], ttl: ip[2] },
    tcp: { sport, dport: 80, seq: 100001, ack: 500001, flags: 'PSH, ACK' },
    payload: REQ_PAYLOAD,
  }
}

function res(
  eth: [string, string],
  ip: [string, string, number],
  dport: number,
): Headers {
  return {
    eth: { src: eth[0], dst: eth[1] },
    ip: { src: ip[0], dst: ip[1], ttl: ip[2] },
    tcp: { sport: 80, dport, seq: 500001, ack: 100042, flags: 'PSH, ACK' },
    payload: RES_PAYLOAD,
  }
}

/** 0: データのみ / 1: +TCP / 2: +IP / 3: +Ethernet */
export type EncapLevel = 0 | 1 | 2 | 3

export interface JourneyStep {
  id: string
  /** パケットがいるノード（NODES の添字） */
  node: number
  title: Localized
  body: Localized
  bullets: Localized[]
  inH: Headers | null
  outH: Headers | null
  /** カプセル化アニメーションで順に表示する層の数 */
  sequence: EncapLevel[]
  /** そのデバイスが見る最上位の層。1=リンク 2=ネットワーク 3=トランスポート 4=アプリケーション */
  processed: 1 | 2 | 3 | 4
}

export interface JourneyNode {
  id: string
  label: Localized
  sub: Localized
}

export const NODES: JourneyNode[] = [
  { id: 'pc', label: L('あなたの PC', 'Your PC'), sub: L(`${PC_IP}（プライベート）`, `${PC_IP} (private)`) },
  {
    id: 'home',
    label: L('自宅ルーター (NAT)', 'Home router (NAT)'),
    sub: L(`LAN 192.168.1.1 / WAN ${NAT_IP}`, `LAN 192.168.1.1 / WAN ${NAT_IP}`),
  },
  { id: 'isp', label: L('ISP ルーター', 'ISP router'), sub: L('アクセス網の出口', 'Access network edge') },
  { id: 'ixp', label: L('IXP / バックボーン', 'IXP / backbone'), sub: L('AS 間の相互接続 (BGP)', 'AS interconnect (BGP)') },
  { id: 'dc', label: L('データセンタールーター', 'Data-center router'), sub: L('203.0.113.0/24 に接続', 'Connected to 203.0.113.0/24') },
  { id: 'server', label: L('Web サーバー', 'Web server'), sub: L(`${SRV_IP}（グローバル）`, `${SRV_IP} (public)`) },
]

export const DNS_NODE = {
  label: L('DNS リゾルバー', 'DNS resolver'),
  sub: L('www.example.com → 203.0.113.10（解決済み）', 'www.example.com → 203.0.113.10 (already resolved)'),
}

export function buildSteps(): JourneyStep[] {
  // 往路
  const s0 = req([MAC.pc, MAC.homeLan], [PC_IP, SRV_IP, 64], 52344)
  const s1 = req([MAC.homeWan, MAC.ispA], [NAT_IP, SRV_IP, 63], 40012)
  const s2 = req([MAC.ispB, MAC.ixpA], [NAT_IP, SRV_IP, 62], 40012)
  const s3 = req([MAC.ixpB, MAC.dcA], [NAT_IP, SRV_IP, 61], 40012)
  const s4 = req([MAC.dcB, MAC.srv], [NAT_IP, SRV_IP, 60], 40012)
  // 復路
  const r0 = res([MAC.srv, MAC.dcB], [SRV_IP, NAT_IP, 64], 40012)
  const r1In = res([MAC.ispA, MAC.homeWan], [SRV_IP, NAT_IP, 61], 40012)
  const r1Out = res([MAC.homeLan, MAC.pc], [SRV_IP, PC_IP, 60], 52344)

  return [
    {
      id: 'send',
      node: 0,
      title: L('PC: データを包む（カプセル化）', 'PC: build the packet (encapsulation)'),
      body: L(
        'ブラウザが HTTP リクエストを作り、OS の TCP が送信元ポート 52344（エフェメラルポート）・宛先ポート 80 のセグメントに包みます。IP は宛先 203.0.113.10（DNS で解決済みとします）のパケットに包み、TTL を 64 に設定します。宛先はサブネットの外なので、次の転送先はデフォルトゲートウェイです。ARP で調べたゲートウェイの MAC アドレスを宛先にして Ethernet フレームにします。',
        'The browser builds an HTTP request. The OS TCP stack wraps it in a segment (source port 52344, an ephemeral port; destination port 80), and IP wraps that in a packet to 203.0.113.10 (assume DNS already resolved it) with TTL 64. The destination is outside the subnet, so the next hop is the default gateway: the Ethernet frame is addressed to the gateway MAC found via ARP.',
      ),
      bullets: [
        L('IP の宛先は最終目的地のサーバー、MAC の宛先は「次の1ホップ」', 'IP destination = final server; MAC destination = only the next hop'),
        L('TTL の初期値 64 は Linux / macOS の一般的な既定値（Windows は 128）', 'Initial TTL 64 is a common default on Linux/macOS (Windows uses 128)'),
      ],
      inH: null,
      outH: s0,
      sequence: [0, 1, 2, 3],
      processed: 4,
    },
    {
      id: 'home',
      node: 1,
      title: L('自宅ルーター: NAT・TTL 減算・MAC 書き換え', 'Home router: NAT, TTL decrement, MAC rewrite'),
      body: L(
        'ルーターは Ethernet ヘッダを外し、IP ヘッダの宛先を見てデフォルトルートで転送すると決めます。このとき NAT（NAPT）が送信元 192.168.1.23:52344 を WAN 側のグローバルアドレス 198.51.100.7:40012 に書き換え、変換表に記録します。TTL を 1 減らし、ISP 側のインターフェースの MAC を送信元、ISP ルーターの MAC を宛先とする新しい Ethernet ヘッダを付けます。',
        'The router strips the Ethernet header, looks at the destination IP and picks the default route. NAT (NAPT) rewrites the source 192.168.1.23:52344 to the WAN address 198.51.100.7:40012 and records the mapping. TTL is decremented, and a new Ethernet header is added: source = its WAN-side MAC, destination = the ISP router MAC.',
      ),
      bullets: [
        L('送信元 IP がプライベート → グローバルに変わる（IP が変わる数少ない場面）', 'Source IP changes private → public (one of the few places IP addresses change)'),
        L('NAT はポート番号（L4）も書き換えるので、IP だけのルーターより上の層まで触る', 'NAT also rewrites the port (L4), so it looks above plain L3 forwarding'),
        L('IP / TCP のチェックサムも再計算される', 'IP and TCP checksums are recomputed'),
      ],
      inH: s0,
      outH: s1,
      sequence: [3, 2, 3],
      processed: 3,
    },
    {
      id: 'isp',
      node: 2,
      title: L('ISP ルーター: ルーティングテーブルで転送', 'ISP router: route by table lookup'),
      body: L(
        'ISP のルーターは宛先 IP を経路表と照合し、最長一致（longest prefix match）した経路の次ホップへ転送します。IP の送信元・宛先は変わらず、TTL が 1 減り、Ethernet ヘッダだけが次のリンク用に付け替えられます。',
        'The ISP router matches the destination IP against its routing table (longest prefix match) and forwards to that next hop. Source and destination IP stay as they are, TTL drops by one, and only the Ethernet header is replaced for the next link.',
      ),
      bullets: [
        L('TTL が 0 になるとルーターは破棄して ICMP Time Exceeded を返す（traceroute の原理）', 'When TTL hits 0 the router drops the packet and sends ICMP Time Exceeded (the basis of traceroute)'),
        L('ルーターが見るのは L3 まで。TCP の中身は読まない', 'A plain router only looks at L3; it does not read TCP'),
      ],
      inH: s1,
      outH: s2,
      sequence: [3, 2, 3],
      processed: 2,
    },
    {
      id: 'ixp',
      node: 3,
      title: L('IXP / バックボーン: AS をまたぐ', 'IXP / backbone: crossing autonomous systems'),
      body: L(
        'ISP とデータセンターの事業者は別の AS（自律システム）で、IXP やトランジット網で相互接続されています。AS 間の経路は BGP で交換されたものです。実際にはここに多数のルーターが並びますが、図では1台にまとめています。各ルーターが同じ処理（TTL 減算、Ethernet ヘッダの付け替え）を繰り返します。',
        'The ISP and the data-center operator are different autonomous systems (ASes), interconnected at an IXP or via transit. Inter-AS routes are exchanged with BGP. In reality many routers sit here; the figure collapses them into one. Each repeats the same work: decrement TTL and swap the Ethernet header.',
      ),
      bullets: [
        L('L2 は「リンクごと」。このリンクの MAC は前後のリンクとは無関係', 'L2 is per link: this link’s MACs are unrelated to the previous and next links'),
      ],
      inH: s2,
      outH: s3,
      sequence: [3, 2, 3],
      processed: 2,
    },
    {
      id: 'dc',
      node: 4,
      title: L('データセンタールーター: 宛先ネットワークに到達', 'Data-center router: reached the destination network'),
      body: L(
        '宛先 203.0.113.10 はこのルーターに直接接続されたネットワーク内にあります。ルーターは ARP で 203.0.113.10 の MAC アドレスを調べ、それを宛先 MAC にしたフレームを送ります。ここで初めて、宛先 MAC がサーバー自身のものになります。',
        'The destination 203.0.113.10 is on a network directly attached to this router. It resolves the server’s MAC with ARP and uses it as the destination MAC. Only now does the frame’s destination MAC belong to the final server.',
      ),
      bullets: [
        L('最終ホップだけ「宛先 IP のホストの MAC」が宛先 MAC になる', 'Only on the last hop is the destination MAC the MAC of the destination-IP host'),
      ],
      inH: s3,
      outH: s4,
      sequence: [3, 2, 3],
      processed: 2,
    },
    {
      id: 'server',
      node: 5,
      title: L('サーバー: 受信して順に外す（デカプセル化）', 'Server: receive and unwrap (decapsulation)'),
      body: L(
        'サーバーは宛先 MAC が自分宛てなのを確認して Ethernet ヘッダを外し、宛先 IP が自分なので IP ヘッダを外します。プロトコル番号 6（TCP）から TCP に渡され、宛先ポート 80 を待ち受けている Web サーバープロセスへ HTTP データが届きます。TTL は 4 台のルーターを経て 64 → 60 になっています。',
        'The server checks the destination MAC is its own and strips the Ethernet header, then sees the destination IP is its own and strips the IP header. Protocol number 6 hands the payload to TCP, and port 80 delivers the HTTP data to the listening web-server process. TTL went 64 → 60 over four routers.',
      ),
      bullets: [
        L('送信元 IP は NAT 後の 198.51.100.7。サーバーは 192.168.1.23 を知らない', 'The source IP is the post-NAT 198.51.100.7; the server never sees 192.168.1.23'),
      ],
      inH: s4,
      outH: null,
      sequence: [3, 2, 1, 0],
      processed: 4,
    },
    {
      id: 'reply',
      node: 5,
      title: L('サーバー: 応答を送る（送信元と宛先が入れ替わる）', 'Server: send the response (source and destination swap)'),
      body: L(
        '応答では送信元と宛先が入れ替わります。宛先は NAT のグローバル側 198.51.100.7:40012 です。TTL は新たに 64 から始まり、往路とは独立に経路が選ばれます（往復で同じ経路とは限りません）。',
        'In the response, source and destination swap. The destination is the NAT’s public side, 198.51.100.7:40012. TTL starts fresh at 64, and the return path is chosen independently (it need not mirror the outbound path).',
      ),
      bullets: [
        L('seq / ack も入れ替わる：ack = 100001 + 41 バイト = 100042', 'seq/ack swap roles too: ack = 100001 + 41 bytes = 100042'),
        L('途中のルーターも往路と同じく TTL を減らし MAC を付け替える', 'Routers on the way back decrement TTL and rewrite MACs just as before'),
      ],
      inH: null,
      outH: r0,
      sequence: [0, 1, 2, 3],
      processed: 4,
    },
    {
      id: 'reverse-nat',
      node: 1,
      title: L('自宅ルーター: 逆方向の NAT', 'Home router: reverse NAT'),
      body: L(
        '応答は TTL 61 で自宅ルーターに届きます。ルーターは変換表から「198.51.100.7:40012 ← 192.168.1.23:52344」を引き当て、宛先を 192.168.1.23:52344 に戻します。TTL を減らし、LAN 側の MAC を送信元、PC の MAC を宛先にして送り出します。変換表にエントリがない外部からの通信は転送されません。',
        'The response reaches the home router with TTL 61. It looks up the NAT table entry for 198.51.100.7:40012 ↔ 192.168.1.23:52344 and restores the destination to 192.168.1.23:52344. It decrements TTL and sends the frame with its LAN-side MAC as source and the PC’s MAC as destination. Unsolicited inbound traffic with no table entry is not forwarded.',
      ),
      bullets: [
        L('宛先 IP / ポートがグローバル → プライベートに戻る', 'Destination IP/port go back from public to private'),
      ],
      inH: r1In,
      outH: r1Out,
      sequence: [3, 2, 3],
      processed: 3,
    },
    {
      id: 'receive',
      node: 0,
      title: L('PC: 受信してデカプセル化', 'PC: receive and decapsulate'),
      body: L(
        'PC は Ethernet → IP → TCP の順にヘッダを外し、宛先ポート 52344 に対応するブラウザのソケットへ HTTP 応答を渡します。これで 1 回の往復が完了です。',
        'The PC strips Ethernet, IP and TCP in turn and delivers the HTTP response to the browser’s socket bound to port 52344. One round trip is complete.',
      ),
      bullets: [],
      inH: r1Out,
      outH: null,
      sequence: [3, 2, 1, 0],
      processed: 4,
    },
  ]
}

export interface FieldRow {
  key: string
  layer: 'eth' | 'ip' | 'tcp'
  label: Localized
  inV: string | null
  outV: string | null
  changed: boolean
}

const FIELD_DEFS: { key: string; layer: FieldRow['layer']; label: Localized; get: (h: Headers) => string }[] = [
  { key: 'eth.dst', layer: 'eth', label: L('宛先 MAC', 'Dst MAC'), get: (h) => h.eth.dst },
  { key: 'eth.src', layer: 'eth', label: L('送信元 MAC', 'Src MAC'), get: (h) => h.eth.src },
  { key: 'ip.src', layer: 'ip', label: L('送信元 IP', 'Src IP'), get: (h) => h.ip.src },
  { key: 'ip.dst', layer: 'ip', label: L('宛先 IP', 'Dst IP'), get: (h) => h.ip.dst },
  { key: 'ip.ttl', layer: 'ip', label: L('TTL', 'TTL'), get: (h) => String(h.ip.ttl) },
  { key: 'tcp.sport', layer: 'tcp', label: L('送信元ポート', 'Src port'), get: (h) => String(h.tcp.sport) },
  { key: 'tcp.dport', layer: 'tcp', label: L('宛先ポート', 'Dst port'), get: (h) => String(h.tcp.dport) },
  { key: 'tcp.seq', layer: 'tcp', label: L('シーケンス番号', 'Sequence no.'), get: (h) => String(h.tcp.seq) },
  { key: 'tcp.ack', layer: 'tcp', label: L('確認応答番号', 'Ack no.'), get: (h) => String(h.tcp.ack) },
  { key: 'tcp.flags', layer: 'tcp', label: L('フラグ', 'Flags'), get: (h) => h.tcp.flags },
]

export function fieldRows(inH: Headers | null, outH: Headers | null): FieldRow[] {
  return FIELD_DEFS.map((d) => {
    const inV = inH ? d.get(inH) : null
    const outV = outH ? d.get(outH) : null
    return { key: d.key, layer: d.layer, label: d.label, inV, outV, changed: inV !== null && outV !== null && inV !== outV }
  })
}

/** ヘッダ値をまとめて取り出す（カプセル化ビュー用） */
export function fieldValue(h: Headers, key: string): string {
  const d = FIELD_DEFS.find((f) => f.key === key)
  return d ? d.get(h) : ''
}
