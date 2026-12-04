import type { Localized } from '../../i18n'
import type { SequenceActor, SequenceMessage } from '../../components/SequenceDiagram'

const L = (ja: string, en: string): Localized => ({ ja, en })

export interface Options {
  /** ブラウザ / OS の DNS キャッシュにある */
  dnsCached: boolean
  /** HTTP/3 (QUIC over UDP) */
  http3: boolean
  /** TLS 1.3 / QUIC の 0-RTT 再開（過去に接続済みでセッションチケットを持つ） */
  zeroRtt: boolean
}

export type PhaseId = 'dns' | 'tcp' | 'tls' | 'quic' | 'http' | 'render'
export type Group = 'dns' | 'handshake' | 'http'

export interface WebStep {
  phaseId: PhaseId
  message: SequenceMessage
  code: string
  what: Localized
  why: Localized
  /** このメッセージで増える往復回数（応答が戻った時点で +1） */
  rttDelta: number
  /** ここまでの累計 */
  rtt: number
}

export const PHASE_TITLE: Record<PhaseId, Localized> = {
  dns: L('DNS 解決', 'DNS resolution'),
  tcp: L('TCP 3ウェイハンドシェイク', 'TCP 3-way handshake'),
  tls: L('TLS 1.3 ハンドシェイク（1-RTT）', 'TLS 1.3 handshake (1-RTT)'),
  quic: L('QUIC ハンドシェイク（トランスポート + TLS 1.3 を統合）', 'QUIC handshake (transport + TLS 1.3 combined)'),
  http: L('HTTP リクエスト / レスポンス', 'HTTP request / response'),
  render: L('レンダリング', 'Rendering'),
}

export const GROUP_OF: Record<PhaseId, Group> = {
  dns: 'dns',
  tcp: 'handshake',
  tls: 'handshake',
  quic: 'handshake',
  http: 'http',
  render: 'http',
}

export const ACTORS: SequenceActor[] = [
  { id: 'browser', label: L('ブラウザ', 'Browser'), color: '#4f46e5' },
  { id: 'resolver', label: L('DNS リゾルバー', 'DNS resolver'), color: '#0d9488' },
  { id: 'root', label: L('ルート DNS', 'Root DNS'), color: '#64748b' },
  { id: 'tld', label: L('.com TLD DNS', '.com TLD DNS'), color: '#64748b' },
  { id: 'auth', label: L('権威 DNS', 'Authoritative DNS'), color: '#64748b' },
  { id: 'server', label: L('Web サーバー', 'Web server'), color: '#db2777' },
]

interface Draft {
  phaseId: PhaseId
  from: string
  to: string
  label: Localized
  detail?: Localized
  dashed?: boolean
  self?: boolean
  code: string
  what: Localized
  why: Localized
  rttDelta: number
}

const HOST = 'www.example.com'
const IP = '203.0.113.10'

function dnsDrafts(cached: boolean): Draft[] {
  if (cached) {
    return [
      {
        phaseId: 'dns',
        from: 'browser',
        to: 'browser',
        self: true,
        label: L('DNS キャッシュにヒット', 'DNS cache hit'),
        detail: L(`${HOST} = ${IP}`, `${HOST} = ${IP}`),
        code: `;; browser / OS resolver cache\n${HOST}.  A  ${IP}  (TTL remaining: 212 s)`,
        what: L(
          'ブラウザや OS のキャッシュに、まだ TTL が切れていない A レコードが残っています。ネットワークへの問い合わせは発生しません。',
          'The browser or OS cache still holds an A record whose TTL has not expired, so no network query is made.',
        ),
        why: L(
          'DNS の応答には TTL があり、その間は再利用してよい決まりです。同じサイトへの 2 回目以降のアクセスで DNS の待ち時間（最大 4 往復）を省けます。',
          'DNS answers carry a TTL and may be reused until it expires. Repeat visits skip the DNS delay (up to 4 round trips here).',
        ),
        rttDelta: 0,
      },
    ]
  }
  return [
    {
      phaseId: 'dns',
      from: 'browser',
      to: 'resolver',
      label: L(`${HOST} の A は？`, `A record for ${HOST}?`),
      detail: L('再帰クエリ (RD=1) / UDP 53', 'Recursive query (RD=1) / UDP 53'),
      code: `;; HEADER  id: 0x1a2b  flags: rd  QDCOUNT: 1\n;; QUESTION\n${HOST}.  IN  A`,
      what: L(
        'ブラウザ（OS のスタブリゾルバー）が、設定された DNS リゾルバー（ISP や 1.1.1.1 のような公開 DNS）に再帰クエリを送ります。',
        'The browser (via the OS stub resolver) sends a recursive query to its configured resolver (your ISP’s or a public one).',
      ),
      why: L(
        '端末自身は DNS の階層をたどらず、名前解決を丸ごとリゾルバーに任せます。リゾルバーはキャッシュも持つので、多くのユーザーで答えを共有できます。',
        'The device does not walk the DNS hierarchy itself; it delegates the whole job to the resolver, which also caches answers shared across many users.',
      ),
      rttDelta: 0,
    },
    {
      phaseId: 'dns',
      from: 'resolver',
      to: 'root',
      label: L(`${HOST} の A は？`, `A record for ${HOST}?`),
      detail: L('反復クエリ (RD=0)', 'Iterative query (RD=0)'),
      code: `;; HEADER  id: 0x77c1  flags: (none)\n;; QUESTION\n${HOST}.  IN  A`,
      what: L(
        'リゾルバーのキャッシュに情報がないので、ルートサーバー（ヒントファイルに載っている 13 組のアドレス）に聞きます。',
        'With nothing cached, the resolver asks a root server (from its built-in root hints; 13 server addresses/identities).',
      ),
      why: L(
        '名前空間は木構造で、根から順に管理が委任されています。まず根が「.com は誰が管理しているか」を知っています。',
        'The namespace is a tree with delegation from the root down. The root knows who runs .com.',
      ),
      rttDelta: 0,
    },
    {
      phaseId: 'dns',
      from: 'root',
      to: 'resolver',
      label: L('委任: .com の NS', 'Referral: NS for .com'),
      detail: L('答えではなく次の聞き先', 'Not the answer, the next server to ask'),
      dashed: true,
      code: `;; AUTHORITY\ncom.  172800  IN  NS  a.gtld-servers.net.\n;; ADDITIONAL (glue)\na.gtld-servers.net.  172800  IN  A  192.5.6.30`,
      what: L(
        'ルートは名前の答えを持たず、.com を管理するサーバーの NS レコードと、その IP（グルーレコード）を返します。',
        'The root has no answer; it returns NS records for the .com servers plus their IPs (glue).',
      ),
      why: L(
        '委任（referral）により、各サーバーは自分の担当範囲だけ知っていればよく、世界中の名前を 1 か所で持たずに済みます。',
        'Referrals let each server know only its own zone, so no single place has to hold every name in the world.',
      ),
      rttDelta: 1,
    },
    {
      phaseId: 'dns',
      from: 'resolver',
      to: 'tld',
      label: L(`${HOST} の A は？`, `A record for ${HOST}?`),
      code: `;; QUESTION\n${HOST}.  IN  A\n;; to a.gtld-servers.net (192.5.6.30)`,
      what: L('リゾルバーは同じ質問を .com の TLD サーバーに投げ直します。', 'The resolver repeats the same question to a .com TLD server.'),
      why: L('次の委任先をたどるため。', 'To follow the next delegation.'),
      rttDelta: 0,
    },
    {
      phaseId: 'dns',
      from: 'tld',
      to: 'resolver',
      label: L('委任: example.com の NS', 'Referral: NS for example.com'),
      dashed: true,
      code: `;; AUTHORITY\nexample.com.  172800  IN  NS  ns1.dns-provider.example.\n;; ADDITIONAL (glue)\nns1.dns-provider.example.  A  198.51.100.53`,
      what: L(
        'TLD サーバーは example.com を管理する権威 DNS サーバーを教えます（アドレスは例示用）。',
        'The TLD server names the authoritative servers for example.com (addresses are illustrative).',
      ),
      why: L('ドメイン所有者が指定した権威サーバーへ到達するため。', 'To reach the authoritative servers the domain owner chose.'),
      rttDelta: 1,
    },
    {
      phaseId: 'dns',
      from: 'resolver',
      to: 'auth',
      label: L(`${HOST} の A は？`, `A record for ${HOST}?`),
      code: `;; QUESTION\n${HOST}.  IN  A\n;; to ns1.dns-provider.example (198.51.100.53)`,
      what: L('最後に権威サーバーへ質問します。', 'Finally the question goes to the authoritative server.'),
      why: L('実際のレコードを持っているのはここだけだからです。', 'Only this server holds the real records.'),
      rttDelta: 0,
    },
    {
      phaseId: 'dns',
      from: 'auth',
      to: 'resolver',
      label: L(`A ${IP}`, `A ${IP}`),
      detail: L('AA フラグ / TTL 300', 'AA flag / TTL 300'),
      dashed: true,
      code: `;; HEADER  flags: qr aa  ANCOUNT: 1\n;; ANSWER\n${HOST}.  300  IN  A  ${IP}`,
      what: L('権威サーバーが答え（A レコード）と TTL を返します。AA は権威ある応答を意味します。', 'The authoritative server returns the A record and its TTL; AA marks it authoritative.'),
      why: L('これでブラウザが接続すべき IP アドレスが分かります。TTL の間リゾルバーはこの答えをキャッシュします。', 'Now the browser knows which IP to connect to; the resolver caches the answer for the TTL.'),
      rttDelta: 1,
    },
    {
      phaseId: 'dns',
      from: 'resolver',
      to: 'browser',
      label: L(`A ${IP}`, `A ${IP}`),
      detail: L('qr rd ra / TTL 300', 'qr rd ra / TTL 300'),
      dashed: true,
      code: `;; HEADER  id: 0x1a2b  flags: qr rd ra  ANCOUNT: 1\n;; ANSWER\n${HOST}.  300  IN  A  ${IP}`,
      what: L('リゾルバーが最初の質問の ID に対応する応答をブラウザへ返します。', 'The resolver answers the browser’s original query (matching its ID).'),
      why: L(
        '名前解決が完了。以降は IP アドレスで通信します。ここまで、リゾルバーのキャッシュが空の最悪ケースで 4 往復（実際はリゾルバーが root や TLD を覚えていることが多く、もっと短い）。',
        'Resolution is done. This is a worst case with a cold resolver cache: 4 round trips (in practice resolvers usually cache root/TLD referrals, so it is shorter).',
      ),
      rttDelta: 1,
    },
  ]
}

function tcpDrafts(zeroRtt: boolean): Draft[] {
  const ports = ';; 52344 → 443'
  return [
    {
      phaseId: 'tcp',
      from: 'browser',
      to: 'server',
      label: L('SYN', 'SYN'),
      detail: L('seq=2851000', 'seq=2851000'),
      code: `${ports}\nflags: SYN\nseq: 2851000  (ISN, random)\nwindow: 64240\noptions: MSS 1460, SACK permitted, window scale 7`,
      what: L(
        'クライアントが初期シーケンス番号（ISN）を選んで SYN を送り、接続を要求します。MSS やウィンドウスケールなどのオプションも伝えます。',
        'The client picks an initial sequence number (ISN) and sends SYN, advertising options such as MSS and window scaling.',
      ),
      why: L(
        'TCP は信頼性のある順序付きバイトストリームを提供するため、両端が状態（シーケンス番号など）を持ちます。その同期が 3 ウェイハンドシェイクです。ISN をランダムにするのは推測による偽装を防ぐためです。',
        'TCP provides a reliable ordered byte stream, so both ends keep state (sequence numbers etc.). The 3-way handshake synchronizes it; random ISNs make spoofing harder.',
      ),
      rttDelta: 0,
    },
    {
      phaseId: 'tcp',
      from: 'server',
      to: 'browser',
      label: L('SYN-ACK', 'SYN-ACK'),
      detail: L('seq=7003000 ack=2851001', 'seq=7003000 ack=2851001'),
      dashed: true,
      code: `;; 443 → 52344\nflags: SYN, ACK\nseq: 7003000  (server ISN)\nack: 2851001  (client ISN + 1)\noptions: MSS 1460, SACK permitted, window scale 8`,
      what: L(
        'サーバーが自分の ISN を選び、クライアントの SYN を確認（ack = ISN + 1）します。',
        'The server picks its own ISN and acknowledges the client’s SYN (ack = ISN + 1).',
      ),
      why: L('サーバーも到達できること、双方の ISN が互いに伝わったことを示します。', 'It shows the server is reachable and that each side now knows the other’s ISN.'),
      rttDelta: 1,
    },
    {
      phaseId: 'tcp',
      from: 'browser',
      to: 'server',
      label: L('ACK', 'ACK'),
      detail: L('seq=2851001 ack=7003001', 'seq=2851001 ack=7003001'),
      code: `${ports}\nflags: ACK\nseq: 2851001\nack: 7003001  (server ISN + 1)\n${zeroRtt ? '[payload: TLS ClientHello(early_data) + 0-RTT HTTP request — see the TLS step]' : '[no payload — next segment carries the TLS ClientHello]'}`,
      what: zeroRtt
        ? L(
            'クライアントが ACK を返して接続が確立します。この ACK と同じフライトで、次の TLS ClientHello（0-RTT データ付き）を送ります。',
            'The client ACKs and the connection is established; the TLS ClientHello (with 0-RTT data) goes out in the same flight.',
          )
        : L(
            'クライアントが ACK を返して接続が確立（ESTABLISHED）します。ここまでで 1 RTT。ACK は次のデータと一緒に送れるので、待たずに TLS を始められます。',
            'The client ACKs and the connection is ESTABLISHED after 1 RTT. The ACK can be sent together with the next data, so TLS starts without waiting.',
          ),
      why: L('3 ウェイにする理由: 双方が「相手が自分の ISN を受け取った」ことを確認するため、2 往復分のメッセージが最低 3 本必要です。', 'Three messages are the minimum for both sides to confirm that the other received their ISN.'),
      rttDelta: 0,
    },
  ]
}

function tlsDrafts(zeroRtt: boolean): Draft[] {
  if (zeroRtt) {
    return [
      {
        phaseId: 'tls',
        from: 'browser',
        to: 'server',
        label: L('ClientHello (PSK, early_data) + GET', 'ClientHello (PSK, early_data) + GET'),
        detail: L('0-RTT: 最初のフライトに要求を載せる', '0-RTT: request in the first flight'),
        code: `TLS 1.3 ClientHello\n  supported_versions: [0x0304]\n  key_share: x25519 <32 bytes>\n  psk_key_exchange_modes: psk_dhe_ke\n  pre_shared_key: <ticket from previous session>, binder\n  early_data: (empty)\n  alpn: h2, http/1.1\n{early data} HTTP/2 HEADERS  GET /`,
        what: L(
          '以前の接続で受け取ったセッションチケット（PSK）を使い、ClientHello の直後に暗号化した HTTP リクエストを 0-RTT データとして送ります。',
          'Using a session ticket (PSK) from an earlier connection, the client sends an encrypted HTTP request as 0-RTT data right after the ClientHello.',
        ),
        why: L(
          '往復を待たずに要求を送れるため速いですが、0-RTT データはリプレイ攻撃され得ます（RFC 8446 §8）。冪等な GET など安全なリクエストに限るのが原則です。',
          'It saves a round trip, but 0-RTT data can be replayed (RFC 8446 section 8), so only safe, idempotent requests such as GET should use it.',
        ),
        rttDelta: 0,
      },
      {
        phaseId: 'tls',
        from: 'server',
        to: 'browser',
        label: L('ServerHello + {EncryptedExtensions, Finished}', 'ServerHello + {EncryptedExtensions, Finished}'),
        detail: L('Certificate は省略（PSK 再開）', 'No Certificate (PSK resumption)'),
        dashed: true,
        code: `ServerHello\n  pre_shared_key: 0 (selected identity)\n  key_share: x25519 <32 bytes>\n{EncryptedExtensions}  {early_data accepted}\n{Finished}\n// the response to the 0-RTT request follows (see HTTP step)`,
        what: L(
          'サーバーが PSK と 0-RTT データを受け入れ、証明書なしで Finished まで返します。0-RTT で受けたリクエストへの応答はこの直後に続きます。',
          'The server accepts the PSK and the 0-RTT data and completes with Finished (no certificate needed). The response to the 0-RTT request follows right after.',
        ),
        why: L('PSK 再開では以前の認証結果を再利用するため、証明書の送信と検証を省けます。', 'PSK resumption reuses the earlier authentication, so the certificate exchange is skipped.'),
        rttDelta: 1,
      },
      {
        phaseId: 'tls',
        from: 'browser',
        to: 'server',
        label: L('{Finished}', '{Finished}'),
        code: `{EndOfEarlyData}\n{Finished}  verify_data = HMAC(client_handshake_traffic_secret, transcript)`,
        what: L('クライアントが Finished を送りハンドシェイクを完了します。', 'The client sends Finished to complete the handshake.'),
        why: L('ハンドシェイク全体が改ざんされていないことを相互に確認するためです。', 'It confirms that neither side’s view of the handshake was tampered with.'),
        rttDelta: 0,
      },
    ]
  }
  return [
    {
      phaseId: 'tls',
      from: 'browser',
      to: 'server',
      label: L('ClientHello', 'ClientHello'),
      detail: L('key_share (x25519), supported_versions', 'key_share (x25519), supported_versions'),
      code: `TLS 1.3 ClientHello\n  legacy_version: 0x0303\n  random: <32 bytes>\n  cipher_suites: TLS_AES_128_GCM_SHA256 (0x1301),\n                 TLS_AES_256_GCM_SHA384 (0x1302),\n                 TLS_CHACHA20_POLY1305_SHA256 (0x1303)\n  extensions:\n    server_name: ${HOST}\n    supported_versions: [0x0304]   // TLS 1.3\n    supported_groups: [x25519, secp256r1]\n    key_share: x25519 <32-byte public key>\n    signature_algorithms: [ecdsa_secp256r1_sha256, rsa_pss_rsae_sha256, ...]\n    alpn: [h2, http/1.1]`,
      what: L(
        'クライアントが対応する暗号スイート、使いたい TLS バージョン（supported_versions に 0x0304）、鍵交換の公開鍵（key_share、x25519）、SNI、ALPN を送ります。',
        'The client offers cipher suites, the TLS version (0x0304 in supported_versions), its ephemeral key-exchange public key (key_share, x25519), SNI and ALPN.',
      ),
      why: L(
        'TLS 1.3 では「サーバーが選びそうな鍵交換方式の公開鍵」を最初から送っておくことで、鍵合意を 1 往復で終えられます（TLS 1.2 は 2 往復）。ALPN で HTTP/2 を使うことも同時に交渉します。',
        'In TLS 1.3 the client guesses the key-exchange group and sends its key share up front, so key agreement finishes in one round trip (TLS 1.2 needed two). ALPN negotiates HTTP/2 at the same time.',
      ),
      rttDelta: 0,
    },
    {
      phaseId: 'tls',
      from: 'server',
      to: 'browser',
      label: L('ServerHello + {EncryptedExtensions, Certificate, CertificateVerify, Finished}', 'ServerHello + {EncryptedExtensions, Certificate, CertificateVerify, Finished}'),
      detail: L('{ } は ServerHello 以降の暗号化部分', '{ } = encrypted after ServerHello'),
      dashed: true,
      code: `ServerHello\n  supported_versions: 0x0304\n  cipher_suite: TLS_AES_128_GCM_SHA256\n  key_share: x25519 <32-byte public key>\n--- 以降は handshake traffic key で暗号化 / encrypted from here ---\n{EncryptedExtensions}  alpn: h2\n{Certificate}          leaf + intermediates for ${HOST}\n{CertificateVerify}    signature over the handshake transcript\n{Finished}             HMAC over the transcript`,
      what: L(
        'サーバーは自分の key_share を返し、両者が ECDHE の共有秘密から鍵を導出できる状態になります。以降のメッセージ（拡張、証明書、署名、Finished）はすでに暗号化されています。',
        'The server returns its key share, so both sides can derive keys from the ECDHE shared secret. Everything after ServerHello (extensions, certificate, signature, Finished) is already encrypted.',
      ),
      why: L(
        '証明書で「このドメインの正当なサーバー」であることを示し、CertificateVerify の署名で秘密鍵の所有とハンドシェイク全体を結び付けます。鍵交換が一時鍵なので前方秘匿性（過去の通信が後から解読されない）が得られます。',
        'The certificate and CertificateVerify signature prove this is the real server for the domain and bind the whole handshake. Ephemeral keys give forward secrecy.',
      ),
      rttDelta: 1,
    },
    {
      phaseId: 'tls',
      from: 'browser',
      to: 'server',
      label: L('{Finished}', '{Finished}'),
      detail: L('→ 以降アプリケーションデータも暗号化', '→ application data is now encrypted'),
      code: `{Finished}  verify_data = HMAC(client_handshake_traffic_secret, transcript)\n\n// TLS 1.3 handshake = 1 RTT.\n// The client may send HTTP data right after Finished.`,
      what: L(
        'クライアントは証明書を検証し、Finished を返します。これでハンドシェイク完了（TCP の 1 RTT の後、TLS で追加 1 RTT）。HTTP リクエストは Finished の直後に送れます。',
        'The client validates the certificate chain and sends Finished. The handshake is done: 1 extra RTT for TLS on top of TCP’s 1 RTT. The HTTP request can follow immediately.',
      ),
      why: L('相手がトランスクリプトを同じに見ていることを確かめ、アプリケーション用の鍵に切り替えます。', 'It confirms both ends saw the same transcript and switches to application traffic keys.'),
      rttDelta: 0,
    },
  ]
}

function quicDrafts(zeroRtt: boolean): Draft[] {
  if (zeroRtt) {
    return [
      {
        phaseId: 'quic',
        from: 'browser',
        to: 'server',
        label: L('Initial[ClientHello] + 0-RTT[GET]', 'Initial[ClientHello] + 0-RTT[GET]'),
        detail: L('UDP 443 / 0-RTT でリクエスト送信', 'UDP 443 / request sent in 0-RTT'),
        code: `UDP datagram (>= 1200 bytes)\n  Initial: CRYPTO[ClientHello (psk, early_data, alpn h3)]\n  0-RTT:   STREAM id=0  HTTP/3 HEADERS :method GET :path /`,
        what: L(
          '過去のセッションチケットがあるので、最初のデータグラムに ClientHello と暗号化済みの HTTP/3 リクエストを同梱します。',
          'With a session ticket, the very first datagram carries the ClientHello and an already encrypted HTTP/3 request.',
        ),
        why: L('ハンドシェイクを待たずに要求できるため、最初の応答まで 1 RTT です。リプレイされ得るので安全なリクエストに限ります。', 'No waiting for the handshake: the first response arrives after 1 RTT. Replayable, so only safe requests.'),
        rttDelta: 0,
      },
      {
        phaseId: 'quic',
        from: 'server',
        to: 'browser',
        label: L('Initial[ServerHello] + Handshake[{EE, Fin}]', 'Initial[ServerHello] + Handshake[{EE, Fin}]'),
        dashed: true,
        code: `Initial:   CRYPTO[ServerHello]\nHandshake: CRYPTO[{EncryptedExtensions}, {Finished}]\n// 0-RTT accepted; the response follows (see HTTP step)`,
        what: L('サーバーが 0-RTT を受理してハンドシェイクを返します。応答はこの直後に続きます。', 'The server accepts 0-RTT and answers the handshake; the response follows right after.'),
        why: L('QUIC は TLS 1.3 をトランスポートに組み込んでいるため、鍵合意と接続確立が 1 往復で済みます（RFC 9001）。', 'QUIC embeds TLS 1.3 in the transport, so key agreement and connection setup share one round trip (RFC 9001).'),
        rttDelta: 1,
      },
      {
        phaseId: 'quic',
        from: 'browser',
        to: 'server',
        label: L('Handshake[Finished]', 'Handshake[Finished]'),
        code: `Handshake: CRYPTO[{Finished}]\n1-RTT: ACK`,
        what: L('クライアントが Finished を送ってハンドシェイクを完了します。', 'The client sends Finished to complete the handshake.'),
        why: L('ハンドシェイク確認のため。応答の受信は待たずに済んでいます。', 'Handshake confirmation; the response was already delivered.'),
        rttDelta: 0,
      },
    ]
  }
  return [
    {
      phaseId: 'quic',
      from: 'browser',
      to: 'server',
      label: L('Initial[ClientHello]', 'Initial[ClientHello]'),
      detail: L('UDP 443 / key_share, alpn=h3', 'UDP 443 / key_share, alpn=h3'),
      code: `UDP datagram (>= 1200 bytes, padded)\n  Initial packet (long header, version 1)\n    DCID: <random>  SCID: <client CID>\n    CRYPTO frame: TLS 1.3 ClientHello\n      supported_versions: [0x0304]\n      key_share: x25519 <32 bytes>\n      alpn: [h3]\n      quic_transport_parameters: ...`,
      what: L(
        'TCP の SYN に相当する手順はなく、最初の UDP データグラムに TLS 1.3 の ClientHello を載せて送ります。',
        'There is no separate SYN: the first UDP datagram already carries the TLS 1.3 ClientHello.',
      ),
      why: L(
        'QUIC は UDP 上に信頼性・輻輳制御・暗号化を自前で実装したトランスポート（RFC 9000）で、接続確立と TLS 鍵交換を同時に行います。',
        'QUIC (RFC 9000) implements reliability, congestion control and encryption itself on top of UDP, and runs connection setup and the TLS key exchange together.',
      ),
      rttDelta: 0,
    },
    {
      phaseId: 'quic',
      from: 'server',
      to: 'browser',
      label: L('Initial[ServerHello] + Handshake[{EE, Cert, CV, Fin}]', 'Initial[ServerHello] + Handshake[{EE, Cert, CV, Fin}]'),
      dashed: true,
      code: `Initial:   CRYPTO[ServerHello  key_share x25519]\nHandshake: CRYPTO[{EncryptedExtensions}, {Certificate},\n                  {CertificateVerify}, {Finished}]`,
      what: L('サーバーが ServerHello と、暗号化された証明書・署名・Finished を返します。', 'The server returns ServerHello and the encrypted certificate, signature and Finished.'),
      why: L('これで 1 RTT で、トランスポートの接続確立と TLS の認証・鍵合意がともに完了します（TCP + TLS 1.3 では 2 RTT）。', 'In 1 RTT both transport setup and TLS authentication/key agreement are done (TCP + TLS 1.3 takes 2 RTT).'),
      rttDelta: 1,
    },
    {
      phaseId: 'quic',
      from: 'browser',
      to: 'server',
      label: L('Handshake[Finished] + 1-RTT[GET]', 'Handshake[Finished] + 1-RTT[GET]'),
      code: `Handshake: CRYPTO[{Finished}]\n1-RTT:     STREAM id=0  HTTP/3 HEADERS\n             :method GET  :scheme https\n             :authority ${HOST}  :path /`,
      what: L('クライアントが Finished を送り、同じフライトで最初の HTTP/3 リクエストも送ります。', 'The client sends Finished and the first HTTP/3 request in the same flight.'),
      why: L('ハンドシェイクが終わった直後から、待たずに通常のデータを流せます。', 'Application data flows right after the handshake with no extra wait.'),
      rttDelta: 0,
    },
  ]
}

function httpDrafts(o: Options): Draft[] {
  const drafts: Draft[] = []
  if (o.http3) {
    drafts.push({
      phaseId: 'http',
      from: 'server',
      to: 'browser',
      label: L('HTTP/3 200 OK + HTML', 'HTTP/3 200 OK + HTML'),
      detail: L('HEADERS + DATA（QPACK で圧縮）', 'HEADERS + DATA (QPACK-compressed)'),
      dashed: true,
      code: `1-RTT: STREAM id=0\n  HTTP/3 HEADERS (QPACK)\n    :status 200\n    content-type: text/html; charset=utf-8\n    content-encoding: br\n  HTTP/3 DATA <HTML bytes>`,
      what: L(
        'サーバーが HTTP/3 の HEADERS と DATA フレームで HTML を返します。リクエストは QUIC のハンドシェイクと同じフライトで送信済みです。',
        'The server replies with HTTP/3 HEADERS and DATA frames carrying the HTML. The request already left in the same flight as the handshake.',
      ),
      why: L(
        'HTTP/3（RFC 9114）は QUIC のストリームに乗るため、パケットロスが他のストリームを止める TCP のヘッドオブライン・ブロッキングが起きません。',
        'HTTP/3 (RFC 9114) maps each request to a QUIC stream, so a lost packet does not stall other streams as it does on TCP (head-of-line blocking).',
      ),
      rttDelta: o.zeroRtt ? 0 : 1,
    })
    return drafts
  }
  if (!o.zeroRtt) {
    drafts.push({
      phaseId: 'http',
      from: 'browser',
      to: 'server',
      label: L('GET / (HTTP/2)', 'GET / (HTTP/2)'),
      detail: L('HEADERS フレーム（HPACK で圧縮）', 'HEADERS frame (HPACK-compressed)'),
      code: `// HTTP/2 (ALPN: h2), stream 1\nHEADERS (END_STREAM, END_HEADERS)\n  :method: GET\n  :scheme: https\n  :authority: ${HOST}\n  :path: /\n  accept: text/html\n  accept-encoding: gzip, br\n\n// Equivalent HTTP/1.1 text form:\nGET / HTTP/1.1\nHost: ${HOST}\nAccept: text/html\nAccept-Encoding: gzip, br`,
      what: L(
        'ALPN で h2 が選ばれたので、HTTP/2 のバイナリフレーム（HEADERS）でリクエストを送ります。HTTP/1.1 ならテキスト形式の「GET / HTTP/1.1」＋ヘッダ行になり、意味は同じです。',
        'ALPN selected h2, so the request is a binary HEADERS frame. With HTTP/1.1 it would be the text lines “GET / HTTP/1.1” plus headers; the semantics (RFC 9110) are the same.',
      ),
      why: L(
        'HTTP のセマンティクス（メソッド・パス・ヘッダ）は RFC 9110 で共通で、HTTP/2（RFC 9113）はその表現を多重化・ヘッダ圧縮のあるバイナリ形式にしたものです。1 接続で複数リクエストを並行できます。',
        'HTTP semantics (method, path, headers) are shared in RFC 9110; HTTP/2 (RFC 9113) is a binary framing with multiplexing and header compression, allowing parallel requests on one connection.',
      ),
      rttDelta: 0,
    })
  }
  drafts.push({
    phaseId: 'http',
    from: 'server',
    to: 'browser',
    label: L('200 OK + HTML', '200 OK + HTML'),
    detail: L('HEADERS + DATA フレーム', 'HEADERS + DATA frames'),
    dashed: true,
    code: `// HTTP/2 stream 1\nHEADERS\n  :status: 200\n  content-type: text/html; charset=utf-8\n  content-encoding: br\n  cache-control: max-age=600\nDATA (END_STREAM)\n  <!doctype html><html><head><link rel="stylesheet" href="/app.css">...`,
    what: L('サーバーがステータス 200 とレスポンスヘッダ、HTML 本文（DATA フレーム）を返します。', 'The server returns status 200, response headers and the HTML body in DATA frames.'),
    why: L('ブラウザが画面を作るための最初の素材（HTML）を受け取ります。ここで Time To First Byte が決まります。', 'The browser gets the first material for the page (HTML). This is where Time To First Byte is determined.'),
    rttDelta: o.zeroRtt ? 0 : 1,
  })
  return drafts
}

function renderDrafts(): Draft[] {
  return [
    {
      phaseId: 'render',
      from: 'browser',
      to: 'browser',
      self: true,
      label: L('HTML を解析 → DOM', 'Parse HTML → DOM'),
      detail: L('CSS / JS の参照を発見', 'Discovers CSS / JS references'),
      code: `<link rel="stylesheet" href="/app.css">  // render-blocking\n<script src="/app.js" defer></script>     // deferred until parsing ends\n\n// HTML tokenizer → DOM tree\n// Preload scanner finds /app.css and /app.js early`,
      what: L('ブラウザは受信しながら HTML を字句解析・構文解析して DOM を作り、参照されている CSS や JS を見つけます。', 'The browser parses the HTML as it streams in, building the DOM and discovering referenced CSS and JS.'),
      why: L('サブリソースを早く見つけて取得を始めるほど、表示までの時間が短くなります。', 'The earlier subresources are discovered, the sooner the page can render.'),
      rttDelta: 0,
    },
    {
      phaseId: 'render',
      from: 'browser',
      to: 'server',
      label: L('GET /app.css, /app.js', 'GET /app.css, /app.js'),
      detail: L('同じ接続で並行（多重化）', 'Parallel on the same connection (multiplexed)'),
      code: `// new streams on the SAME connection (no new handshake)\nstream 3: GET /app.css\nstream 5: GET /app.js`,
      what: L('接続は再利用されるので、追加のハンドシェイクなしに CSS と JS を並行して要求します。', 'The connection is reused, so CSS and JS are requested in parallel with no new handshake.'),
      why: L('HTTP/2・HTTP/3 の多重化のおかげで、複数のリソースを 1 接続で同時に取得できます。', 'HTTP/2 and HTTP/3 multiplexing fetch several resources at once over one connection.'),
      rttDelta: 0,
    },
    {
      phaseId: 'render',
      from: 'server',
      to: 'browser',
      label: L('200 OK (CSS, JS)', '200 OK (CSS, JS)'),
      dashed: true,
      code: `stream 3: HEADERS :status 200 content-type: text/css + DATA\nstream 5: HEADERS :status 200 content-type: text/javascript + DATA`,
      what: L('CSS と JS が届きます。', 'The CSS and JS arrive.'),
      why: L('CSS が揃わないと見た目が確定しないため、ブラウザは CSS を「描画をブロックするリソース」として待ちます。', 'Styling cannot be finalized without the CSS, so the browser treats it as render-blocking.'),
      rttDelta: 1,
    },
    {
      phaseId: 'render',
      from: 'browser',
      to: 'browser',
      self: true,
      label: L('CSSOM → レンダーツリー → レイアウト → 描画', 'CSSOM → render tree → layout → paint'),
      detail: L('JS 実行、合成して画面に表示', 'Run JS, composite, display'),
      code: `DOM + CSSOM  →  render tree\nlayout (sizes & positions)  →  paint  →  composite on GPU\n// JS runs on the main thread and may modify the DOM/CSSOM`,
      what: L('DOM と CSSOM からレンダーツリーを作り、要素の位置と大きさを計算（レイアウト）し、ピクセルに描いて合成し、画面に表示します。', 'The DOM and CSSOM become the render tree; the browser computes layout, paints pixels, composites layers and shows the page.'),
      why: L('これがユーザーの目に映る最終段階です。ネットワーク往復が少ないほど、ここに到達するのが早くなります。', 'This is what the user finally sees. Fewer network round trips mean reaching it sooner.'),
      rttDelta: 0,
    },
  ]
}

export function buildSteps(o: Options): WebStep[] {
  const drafts: Draft[] = [
    ...dnsDrafts(o.dnsCached),
    ...(o.http3 ? quicDrafts(o.zeroRtt) : [...tcpDrafts(o.zeroRtt), ...tlsDrafts(o.zeroRtt)]),
    ...httpDrafts(o),
    ...renderDrafts(),
  ]
  let acc = 0
  let lastPhase: PhaseId | null = null
  return drafts.map((d) => {
    acc += d.rttDelta
    const message: SequenceMessage = {
      from: d.from,
      to: d.to,
      label: d.label,
      detail: d.detail,
      dashed: d.dashed,
      self: d.self,
      phase: d.phaseId !== lastPhase ? PHASE_TITLE[d.phaseId] : undefined,
    }
    lastPhase = d.phaseId
    return { phaseId: d.phaseId, message, code: d.code, what: d.what, why: d.why, rttDelta: d.rttDelta, rtt: acc }
  })
}

export interface Summary {
  total: number
  byGroup: Record<Group, number>
}

export function summarize(o: Options): Summary {
  const steps = buildSteps(o)
  const byGroup: Record<Group, number> = { dns: 0, handshake: 0, http: 0 }
  for (const s of steps) byGroup[GROUP_OF[s.phaseId]] += s.rttDelta
  return { total: steps.length ? steps[steps.length - 1].rtt : 0, byGroup }
}
