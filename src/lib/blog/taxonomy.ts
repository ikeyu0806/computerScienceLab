/**
 * ブログのカテゴリ・タグ・型。ブラウザからはこのファイルだけを読む
 * （`schema.ts` は front matter パーサを含むのでビルド時専用）。
 */

export type BlogLang = 'ja' | 'en'

export const BLOG_CATEGORIES = ['algorithms', 'ai', 'networking', 'security', 'systems', 'web'] as const
export type BlogCategory = (typeof BLOG_CATEGORIES)[number]

export const CATEGORY_LABELS: Record<BlogCategory, { ja: string; en: string }> = {
  algorithms: { ja: 'アルゴリズム', en: 'Algorithms' },
  ai: { ja: 'AI・機械学習', en: 'AI & ML' },
  networking: { ja: 'ネットワーク', en: 'Networking' },
  security: { ja: 'セキュリティ', en: 'Security' },
  systems: { ja: 'システム', en: 'Systems' },
  web: { ja: 'Web', en: 'Web' },
}

/**
 * 使えるタグの全部。**ここに無いタグを書いた記事はビルドが落ちる。**
 * AI に記事を書かせると表記ゆれでタグが増え続けるため、機械的に縛る。
 * 増やすのは「2本目の記事を具体的に示せるとき」だけ。slug は URL になるので公開後に変えない。
 */
export const TAG_LABELS: Record<string, { ja: string; en: string }> = {
  passkey: { ja: 'パスキー', en: 'Passkeys' },
  webauthn: { ja: 'WebAuthn', en: 'WebAuthn' },
  oauth: { ja: 'OAuth', en: 'OAuth' },
  cryptography: { ja: '暗号', en: 'Cryptography' },
  'post-quantum': { ja: '耐量子暗号', en: 'Post-quantum' },
  tls: { ja: 'TLS', en: 'TLS' },
  http: { ja: 'HTTP', en: 'HTTP' },
  dns: { ja: 'DNS', en: 'DNS' },
  llm: { ja: 'LLM', en: 'LLM' },
  transformer: { ja: 'Transformer', en: 'Transformer' },
  'ai-agent': { ja: 'AIエージェント', en: 'AI agents' },
  optimization: { ja: '最適化', en: 'Optimization' },
  'data-structures': { ja: 'データ構造', en: 'Data structures' },
  complexity: { ja: '計算量', en: 'Complexity' },
  'distributed-systems': { ja: '分散システム', en: 'Distributed systems' },
  languages: { ja: 'プログラミング言語', en: 'Programming languages' },
  graphics: { ja: 'グラフィックス', en: 'Graphics' },
}

export interface BlogPost {
  slug: string
  lang: BlogLang
  title: string
  description: string
  category: BlogCategory
  tags: string[]
  publishedAt: string
  updatedAt: string
  /** 関連する可視化ページの id（`src/features/registry.ts` の `id`） */
  topics: string[]
  /** 先頭の `# 見出し` を除いた Markdown 本文 */
  body: string
}

/** ビルド時に Markdown を HTML にした後の記事。クライアントはこの形で受け取る */
export type RenderedPost = Omit<BlogPost, 'body'> & {
  html: string
  /** h2 見出しの一覧（目次用） */
  toc: { id: string; text: string }[]
}
