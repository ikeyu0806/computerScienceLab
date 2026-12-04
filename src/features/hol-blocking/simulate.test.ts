import { describe, expect, it } from 'vitest'
import { simulate, type Protocol } from './simulate'

const base = (protocol: Protocol, lost: string[], rtt = 8) => ({
  streams: 3,
  packetsPerStream: 4,
  rtt,
  lost: new Set(lost),
  protocol,
})

describe('simulate', () => {
  it('損失がなければ TCP と QUIC は同じ結果になる', () => {
    const tcp = simulate(base('tcp', []))
    const quic = simulate(base('quic', []))
    expect(tcp.delivery).toEqual(quic.delivery)
    expect(tcp.totalBlocked).toBe(0)
    expect(quic.totalBlocked).toBe(0)
  })

  it('QUIC では損失したストリームだけが遅れる', () => {
    const clean = simulate(base('quic', []))
    const quic = simulate(base('quic', ['A2']))
    expect(quic.streamCompletion[1]).toBe(clean.streamCompletion[1])
    expect(quic.streamCompletion[2]).toBe(clean.streamCompletion[2])
    expect(quic.streamCompletion[0]).toBeGreaterThan(clean.streamCompletion[0])
    expect(quic.streamBlocked[1]).toBe(0)
  })

  it('TCP では損失より後ろのパケットが全ストリームで待たされる', () => {
    const clean = simulate(base('tcp', []))
    const tcp = simulate(base('tcp', ['A2']))
    const lostArrival = tcp.arrival[3]
    // 損失より後に送った B2, C2 は先に到着しているが、A2 の再送到着まで配送されない
    expect(tcp.delivery[4]).toBe(lostArrival)
    expect(tcp.delivery[5]).toBe(lostArrival)
    expect(tcp.streamBlocked[1]).toBeGreaterThan(0)
    expect(tcp.streamCompletion[1]).toBeGreaterThan(clean.streamCompletion[1])
    // 損失より前のパケット (A1, B1, C1) は影響を受けない
    expect(tcp.delivery.slice(0, 3)).toEqual(clean.delivery.slice(0, 3))
  })

  it('QUIC のほうが blocked の合計が小さい', () => {
    expect(simulate(base('quic', ['A2'])).totalBlocked).toBeLessThan(simulate(base('tcp', ['A2'])).totalBlocked)
  })

  it('再送しても損失したストリームは約 1 RTT 待つ（QUIC でも損失はタダではない）', () => {
    const clean = simulate(base('quic', []))
    const quic = simulate(base('quic', ['A2']))
    expect(quic.delivery[3] - clean.delivery[3]).toBe(8)
  })

  it('決定的で、スナップショットの状態が整合している', () => {
    const a = simulate(base('tcp', ['A2', 'C3']))
    const b = simulate(base('tcp', ['A2', 'C3']))
    expect(a).toEqual(b)
    const last = a.snapshots[a.snapshots.length - 1]
    expect(last.states.every((s) => s === 'delivered' || s === 'done')).toBe(true)
    expect(a.snapshots[0].states[0]).toBe('inflight')
    expect(a.snapshots[0].states[1]).toBe('unsent')
  })
})
