/**
 * HOL ブロッキングのシミュレーション（React 非依存の純粋関数）。
 *
 * 単純化したモデル（ページ上の説明にも同じ内容を書いている）:
 * - 送信側は 1 tick に 1 パケットを、ストリームをラウンドロビンで交互に送る（A1,B1,C1,A2,...）。
 * - 片道遅延は RTT / 2 tick。帯域・輻輳制御・ウィンドウは考えない。
 * - 損失したパケットは、送信から RTT tick 後に送信側が検知して再送する
 *   （ACK / 重複ACK による検知を「固定遅延」で代用）。再送は送信枠を消費せず、再度は失われない。
 * - 配送順序: TCP は「全体の通し番号が小さいパケットが全て到着済み」、
 *   QUIC は「同じストリームの手前のパケットが全て到着済み」で初めてアプリに渡る。
 * - 到着と同じ tick で渡せる場合は、その tick にアプリへ配送される。
 */

export type Protocol = 'tcp' | 'quic'

export interface SimConfig {
  streams: number
  packetsPerStream: number
  /** 往復遅延（tick）。偶数にする */
  rtt: number
  /** 失われるパケットのラベル（例: "A2"） */
  lost: ReadonlySet<string>
  protocol: Protocol
}

export interface PacketInfo {
  /** 送信順の通し番号 */
  seq: number
  stream: number
  /** ストリーム内の番号（0 始まり） */
  index: number
  label: string
}

export type PacketState =
  | 'unsent'
  | 'inflight'
  | 'lost'
  | 'retransmit'
  | 'blocked'
  | 'delivered'
  | 'done'

export interface Localized {
  ja: string
  en: string
}

export interface Snapshot {
  tick: number
  states: PacketState[]
  description: Localized
}

export interface SimResult {
  packets: PacketInfo[]
  snapshots: Snapshot[]
  /** パケットごとの到着 tick（再送を含む） */
  arrival: number[]
  /** パケットごとのアプリ配送 tick */
  delivery: number[]
  /** ストリームごとの完了 tick（最後のパケットが配送された tick） */
  streamCompletion: number[]
  /** ストリームごとの「到着済みだが未配送」だったパケット × tick の合計 */
  streamBlocked: number[]
  /** 全体の blocked パケット × tick */
  totalBlocked: number
}

export function streamLetter(stream: number): string {
  return String.fromCharCode(65 + stream)
}

export function buildPackets(streams: number, packetsPerStream: number): PacketInfo[] {
  const packets: PacketInfo[] = []
  for (let index = 0; index < packetsPerStream; index++) {
    for (let stream = 0; stream < streams; stream++) {
      packets.push({ seq: packets.length, stream, index, label: `${streamLetter(stream)}${index + 1}` })
    }
  }
  return packets
}

export function simulate(config: SimConfig): SimResult {
  const { streams, packetsPerStream, protocol, lost } = config
  const rtt = Math.max(2, Math.round(config.rtt / 2) * 2)
  const owd = rtt / 2
  const packets = buildPackets(streams, packetsPerStream)
  const n = packets.length

  const isLost = packets.map((p) => lost.has(p.label))
  const sendTick = packets.map((p) => p.seq)
  const arrival = packets.map((_, i) => (isLost[i] ? sendTick[i] + rtt + owd : sendTick[i] + owd))

  // 配送 tick: 順序保証の単位（TCP は全体、QUIC はストリーム）で手前の最大到着 tick
  const delivery: number[] = new Array<number>(n).fill(0)
  const maxByStream: number[] = new Array<number>(streams).fill(0)
  let maxAll = 0
  for (let i = 0; i < n; i++) {
    const s = packets[i].stream
    maxAll = Math.max(maxAll, arrival[i])
    maxByStream[s] = Math.max(maxByStream[s], arrival[i])
    delivery[i] = protocol === 'tcp' ? maxAll : maxByStream[s]
  }

  const stateAt = (i: number, t: number): PacketState => {
    if (t < sendTick[i]) return 'unsent'
    if (t < arrival[i]) {
      if (!isLost[i]) return 'inflight'
      if (t < sendTick[i] + owd) return 'inflight'
      if (t < sendTick[i] + rtt) return 'lost'
      return 'retransmit'
    }
    if (t < delivery[i]) return 'blocked'
    return t === delivery[i] ? 'delivered' : 'done'
  }

  const end = n === 0 ? 0 : Math.max(...delivery)
  const labels = (idx: number[]) => idx.map((i) => packets[i].label).join(', ')
  const snapshots: Snapshot[] = []
  for (let t = 0; t <= end; t++) {
    const all = packets.map((_, i) => i)
    const sent = all.filter((i) => sendTick[i] === t)
    const dropped = all.filter((i) => isLost[i] && sendTick[i] + owd === t)
    const resent = all.filter((i) => isLost[i] && sendTick[i] + rtt === t)
    const arrivedNow = all.filter((i) => arrival[i] === t)
    const buffered = arrivedNow.filter((i) => delivery[i] > t)
    const deliveredNow = all.filter((i) => delivery[i] === t)
    const released = deliveredNow.filter((i) => arrival[i] < t)
    const direct = deliveredNow.filter((i) => arrival[i] === t)

    const ja: string[] = []
    const en: string[] = []
    if (sent.length) {
      ja.push(`${labels(sent)} を送信。`)
      en.push(`Sent ${labels(sent)}.`)
    }
    if (dropped.length) {
      ja.push(`${labels(dropped)} がネットワークで失われた（届くはずの時刻を過ぎても来ない）。`)
      en.push(`${labels(dropped)} was dropped in the network (it should have arrived by now).`)
    }
    if (resent.length) {
      ja.push(`送信側が ${labels(resent)} の損失を検知して再送。`)
      en.push(`The sender detected the loss of ${labels(resent)} and retransmits it.`)
    }
    if (direct.length) {
      ja.push(`${labels(direct)} が到着し、そのままアプリへ配送。`)
      en.push(`${labels(direct)} arrived and was delivered to the application right away.`)
    }
    if (buffered.length) {
      ja.push(
        protocol === 'tcp'
          ? `${labels(buffered)} が到着したが、手前の通し番号に欠けがあるため受信バッファで待機（全ストリームが止まる）。`
          : `${labels(buffered)} が到着したが、同じストリームの手前が欠けているため待機。`,
      )
      en.push(
        protocol === 'tcp'
          ? `${labels(buffered)} arrived but a lower sequence number is still missing, so it waits in the receive buffer (all streams stall).`
          : `${labels(buffered)} arrived but an earlier packet of the same stream is missing, so it waits.`,
      )
    }
    if (released.length) {
      ja.push(`欠けが埋まり、待機していた ${labels(released)} をアプリへ一気に配送。`)
      en.push(`The gap was filled, so the waiting ${labels(released)} are released to the application at once.`)
    }
    if (!ja.length) {
      ja.push('動きなし（待機中）。')
      en.push('Nothing new happens this tick.')
    }
    snapshots.push({
      tick: t,
      states: all.map((i) => stateAt(i, t)),
      description: { ja: ja.join(' '), en: en.join(' ') },
    })
  }

  const streamCompletion = new Array<number>(streams).fill(0)
  const streamBlocked = new Array<number>(streams).fill(0)
  for (let i = 0; i < n; i++) {
    const s = packets[i].stream
    streamCompletion[s] = Math.max(streamCompletion[s], delivery[i])
    streamBlocked[s] += delivery[i] - arrival[i]
  }
  const totalBlocked = streamBlocked.reduce((a, b) => a + b, 0)

  return { packets, snapshots, arrival, delivery, streamCompletion, streamBlocked, totalBlocked }
}
