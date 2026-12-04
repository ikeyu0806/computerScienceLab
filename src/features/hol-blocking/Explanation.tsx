import { Panel, Prose } from '../../components/ui'
import { useI18n } from '../../i18n'

export function Explanation() {
  const { lang } = useI18n()
  return (
    <Panel>
      <Prose>
        {lang === 'ja' ? (
          <>
            <h2>HOL（先頭ブロッキング）とは</h2>
            <p>
              Head-of-Line blocking は、列の先頭が詰まると後ろが全部待たされる現象です。ここで扱うのは
              <strong>トランスポート層</strong>のもので、HTTP/2 over TCP では複数のストリーム（画像・CSS・API など）が
              <strong>1 本の順序付きバイト列</strong>に多重化されて流れます。
            </p>
            <h2>なぜ TCP で起きるのか</h2>
            <p>
              TCP は「通し番号の順にバイトを渡す」ことを保証します。パケットが 1 つ失われると、その後ろのデータが先に届いていても、
              OS は欠けた部分が再送で埋まるまでアプリケーションに渡せません。TCP はストリームの境界を知らないので、
              損失と無関係なストリームのデータも一緒に止まります。上のタイムラインの斜線（⏸）が、届いているのに渡せない待機です。
            </p>
            <h2>QUIC（HTTP/3）はどう解決するか</h2>
            <p>
              QUIC は UDP の上に作られ、ストリームごとに独立したオフセットで順序を管理します。パケットが失われたら、
              <strong>そのパケットが運んでいたストリームだけ</strong>が再送を待ち、他のストリームはそのままアプリに渡されます。
            </p>
            <h2>限界と注意点</h2>
            <ul>
              <li>QUIC でも損失は無料ではありません。損失したストリームは検知と再送のぶん（おおよそ 1 RTT 以上）遅れます。</li>
              <li>HTTP/1.1 は 1 接続で 1 リクエストずつ処理するため、アプリ層の HOL があります（複数接続で回避）。HTTP/2 はそれをストリーム多重化で解消しました。</li>
              <li>
                ヘッダー圧縮では、HTTP/2 の HPACK は順序どおりの処理を前提にします（TCP が順序を保証するので成立）。HTTP/3 の
                QPACK は、ストリームの順序が保証されなくてもヘッダー復号で詰まりにくいよう設計されています。
              </li>
              <li>損失がほぼ無い回線では、両者の差はほとんど出ません。差が出るのはパケット損失がある（モバイル回線など）環境です。</li>
            </ul>
            <h2>このモデルの単純化</h2>
            <ul>
              <li>送信側は 1 tick に 1 パケットを、ストリームを交互（A1, B1, C1, A2, ...）に送ります。片道遅延は RTT の半分です。</li>
              <li>損失の検知は送信から RTT tick 後の固定遅延とし、再送は 1 回で必ず届くとします（再送は送信枠を使いません）。</li>
              <li>帯域・輻輳制御・ウィンドウ・タイムアウト・ACK の詳細・暗号化は扱いません。</li>
            </ul>
          </>
        ) : (
          <>
            <h2>What is head-of-line blocking?</h2>
            <p>
              Head-of-line (HOL) blocking means that when the item at the front of a queue is stuck, everything behind it waits. Here
              we look at the <strong>transport-level</strong> kind: with HTTP/2 over TCP, many streams (images, CSS, API calls...) are
              multiplexed into <strong>one ordered byte stream</strong>.
            </p>
            <h2>Why TCP causes it</h2>
            <p>
              TCP guarantees that bytes are handed over in sequence-number order. When one packet is lost, the kernel cannot give the
              application any later data, even if it has already arrived, until the retransmission fills the gap. TCP does not know
              stream boundaries, so streams unrelated to the loss stall too. The hatched cells (⏸) in the timeline are packets that
              arrived but cannot be delivered yet.
            </p>
            <h2>How QUIC (HTTP/3) fixes it</h2>
            <p>
              QUIC runs over UDP and orders data with independent offsets per stream. When a packet is lost, only{' '}
              <strong>the stream that packet belonged to</strong> waits for the retransmission; other streams keep delivering.
            </p>
            <h2>Limits and caveats</h2>
            <ul>
              <li>QUIC does not make loss free. The affected stream still waits for detection and retransmission (roughly one RTT or more).</li>
              <li>HTTP/1.1 has application-level HOL blocking (one request at a time per connection; browsers open several connections). HTTP/2 fixed that with stream multiplexing.</li>
              <li>
                For header compression, HPACK in HTTP/2 relies on in-order processing (which TCP guarantees). HTTP/3 uses QPACK, which is
                designed to limit header-decoding stalls when streams are not ordered with respect to each other.
              </li>
              <li>On a nearly lossless path the two behave almost the same. The difference shows up where packets are lost, such as on mobile networks.</li>
            </ul>
            <h2>Simplifications in this model</h2>
            <ul>
              <li>The sender sends one packet per tick, alternating streams (A1, B1, C1, A2, ...). One-way delay is half the RTT.</li>
              <li>Loss is detected a fixed RTT after sending, and the single retransmission always arrives (it does not use a send slot).</li>
              <li>Bandwidth, congestion control, windows, timeouts, ACK details and encryption are not modeled.</li>
            </ul>
          </>
        )}
      </Prose>
    </Panel>
  )
}
