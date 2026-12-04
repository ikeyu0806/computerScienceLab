import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { Localized } from '../i18n'

/**
 * 学習トピック（可視化ページ）の一覧。**ページを増やしたらここに1件足すだけで**
 * ルーティング・一覧・ブログからのリンクに反映される。
 *
 * `id` は URL（`/learn/<id>`）になるので公開後に変えない。
 */
export type TopicCategory = 'algorithms' | 'machine-learning' | 'networking' | 'security' | 'graphics'

export interface Topic {
  id: string
  category: TopicCategory
  title: Localized
  summary: Localized
  /** 使っている描画技術。一覧のバッジに出す */
  tech: ('three.js' | 'd3' | 'recharts' | 'svg' | 'webauthn')[]
  component: LazyExoticComponent<ComponentType>
}

export const TOPIC_CATEGORIES: Record<TopicCategory, Localized> = {
  algorithms: { ja: 'アルゴリズム', en: 'Algorithms' },
  'machine-learning': { ja: '機械学習', en: 'Machine Learning' },
  networking: { ja: 'インターネット', en: 'Networking' },
  security: { ja: '認証・セキュリティ', en: 'Auth & Security' },
  graphics: { ja: '3Dグラフィックス', en: '3D Graphics' },
}

export const TOPICS: Topic[] = [
  {
    id: 'sorting',
    category: 'algorithms',
    title: { ja: 'ソートアルゴリズム', en: 'Sorting Algorithms' },
    summary: {
      ja: 'バブル・挿入・マージ・クイック・ヒープソートの比較と交換を1手ずつ再生し、計算量の違いを体感する。',
      en: 'Replay bubble, insertion, merge, quick and heap sort one comparison at a time and feel the difference in complexity.',
    },
    tech: ['svg'],
    component: lazy(() => import('./sorting/SortingPage')),
  },
  {
    id: 'pathfinding',
    category: 'algorithms',
    title: { ja: 'グラフ探索と最短経路', en: 'Graph Search & Shortest Paths' },
    summary: {
      ja: 'BFS・DFS・ダイクストラ・A* が迷路をどう探索するかを、壁を描きながら比較する。',
      en: 'Draw walls on a grid and compare how BFS, DFS, Dijkstra and A* explore it.',
    },
    tech: ['svg'],
    component: lazy(() => import('./pathfinding/PathfindingPage')),
  },
  {
    id: 'dynamic-programming',
    category: 'algorithms',
    title: { ja: '動的計画法', en: 'Dynamic Programming' },
    summary: {
      ja: 'ナップサック問題と編集距離のDPテーブルが埋まっていく様子と、どのセルを参照したかを追う。',
      en: 'Watch the DP table for knapsack and edit distance fill up, and see which cells each step depends on.',
    },
    tech: ['svg'],
    component: lazy(() => import('./dynamic-programming/DynamicProgrammingPage')),
  },
  {
    id: 'big-o',
    category: 'algorithms',
    title: { ja: '計算量（Big-O）', en: 'Big-O Complexity' },
    summary: {
      ja: 'O(1) から O(2ⁿ) まで、入力サイズに対する増え方をグラフで比べる。',
      en: 'Compare how O(1) through O(2ⁿ) grow with input size on an interactive chart.',
    },
    tech: ['recharts'],
    component: lazy(() => import('./big-o/BigOPage')),
  },
  {
    id: 'gradient-descent',
    category: 'machine-learning',
    title: { ja: '勾配降下法と最適化', en: 'Gradient Descent & Optimizers' },
    summary: {
      ja: '3Dの損失曲面の上で SGD・Momentum・Adam が谷を下る軌跡を比べる。',
      en: 'Compare SGD, Momentum and Adam descending a 3D loss surface.',
    },
    tech: ['three.js', 'recharts'],
    component: lazy(() => import('./gradient-descent/GradientDescentPage')),
  },
  {
    id: 'neural-network',
    category: 'machine-learning',
    title: { ja: 'ニューラルネットワークの学習', en: 'Training a Neural Network' },
    summary: {
      ja: '小さな多層パーセプトロンをブラウザ内で学習させ、決定境界と損失の変化をリアルタイムに見る。',
      en: 'Train a small MLP in the browser and watch its decision boundary and loss evolve in real time.',
    },
    tech: ['svg', 'recharts'],
    component: lazy(() => import('./neural-network/NeuralNetworkPage')),
  },
  {
    id: 'attention',
    category: 'machine-learning',
    title: { ja: 'Attention のしくみ', en: 'How Attention Works' },
    summary: {
      ja: '文の各トークンがどのトークンに注目するかをヒートマップで見ながら、Q・K・V から softmax までの計算を1段ずつ追う。',
      en: 'See which tokens each token attends to as a heatmap, and step through the computation from Q, K, V to softmax.',
    },
    tech: ['svg'],
    component: lazy(() => import('./attention/AttentionPage')),
  },
  {
    id: 'packet-journey',
    category: 'networking',
    title: { ja: 'パケットの旅（3D）', en: 'A Packet’s Journey (3D)' },
    summary: {
      ja: 'ブラウザからサーバーまで、ルーターを経由してパケットが届く様子と、プロトコル階層のカプセル化を3Dで見る。',
      en: 'Follow a packet from your browser through routers to a server, and see protocol encapsulation in 3D.',
    },
    tech: ['three.js'],
    component: lazy(() => import('./packet-journey/PacketJourneyPage')),
  },
  {
    id: 'web-request',
    category: 'networking',
    title: { ja: 'URLを入力してから表示まで', en: 'From URL to Rendered Page' },
    summary: {
      ja: 'DNS解決・TCPハンドシェイク・TLS 1.3・HTTPリクエストを、シーケンス図で1ステップずつ追う。',
      en: 'Step through DNS resolution, the TCP handshake, TLS 1.3 and the HTTP request as a sequence diagram.',
    },
    tech: ['svg'],
    component: lazy(() => import('./web-request/WebRequestPage')),
  },
  {
    id: 'hol-blocking',
    category: 'networking',
    title: { ja: 'HOLブロッキング：HTTP/2 と HTTP/3', en: 'Head-of-Line Blocking: HTTP/2 vs HTTP/3' },
    summary: {
      ja: 'パケットを1つ落としたとき、TCP 上の HTTP/2 では全ストリームが止まり、QUIC 上の HTTP/3 では1本だけが待つ様子を並べて比べる。',
      en: 'Drop a packet and compare: HTTP/2 over TCP stalls every stream, while HTTP/3 over QUIC only delays the stream that lost data.',
    },
    tech: ['svg'],
    component: lazy(() => import('./hol-blocking/HolBlockingPage')),
  },
  {
    id: 'passkey',
    category: 'security',
    title: { ja: 'パスキー（WebAuthn）', en: 'Passkeys (WebAuthn)' },
    summary: {
      ja: '登録と認証のチャレンジ・署名の流れを図で追い、ブラウザで実際にパスキーを作って試す。',
      en: 'Trace the challenge-and-signature flow for registration and sign-in, then create a real passkey in your browser.',
    },
    tech: ['svg', 'webauthn'],
    component: lazy(() => import('./passkey/PasskeyPage')),
  },
  {
    id: 'oauth-oidc',
    category: 'security',
    title: { ja: 'OAuth 2.0 と OpenID Connect', en: 'OAuth 2.0 & OpenID Connect' },
    summary: {
      ja: '認可コードフロー + PKCE を、ブラウザ・アプリ・認可サーバーの間のやり取りとして追う。',
      en: 'Follow the authorization code flow with PKCE between the browser, app and authorization server.',
    },
    tech: ['svg'],
    component: lazy(() => import('./oauth-oidc/OAuthPage')),
  },
  {
    id: 'hashing',
    category: 'security',
    title: { ja: 'ハッシュとパスワード保存', en: 'Hashing & Password Storage' },
    summary: {
      ja: 'SHA-256 の雪崩効果、ソルト、ストレッチングがなぜ必要かを入力しながら確かめる。',
      en: 'Type to see SHA-256’s avalanche effect and why salts and key stretching matter.',
    },
    tech: ['svg'],
    component: lazy(() => import('./hashing/HashingPage')),
  },
  {
    id: 'threejs-rendering',
    category: 'graphics',
    title: { ja: 'three.js と3Dレンダリングのしくみ', en: 'How three.js Renders 3D' },
    summary: {
      ja: 'シーン・カメラ・レンダラーの関係、座標変換（モデル→ビュー→投影）、ライトとマテリアルを、パラメータを動かしながら確かめる。',
      en: 'Explore how scene, camera and renderer fit together, the model→view→projection transforms, and lights and materials by tweaking parameters live.',
    },
    tech: ['three.js'],
    component: lazy(() => import('./threejs-rendering/ThreeRenderingPage')),
  },
]

export function findTopic(id: string): Topic | undefined {
  return TOPICS.find((t) => t.id === id)
}
