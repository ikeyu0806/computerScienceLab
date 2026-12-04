import frontMatter from 'front-matter'

/**
 * ブログ記事の定義と検証。**記事の正本はリポジトリの Markdown。**
 *
 * - `src/content/blog/ja/<slug>.md` と `src/content/blog/en/<slug>.md` を**必ず対で置く**
 * - ファイル名がそのまま URL（`/blog/<slug>`, `/en/blog/<slug>`）になる。公開後に変えない
 * - front matter が壊れていると `npm run build` / `npm run dev` が落ちる
 *
 * このファイルはブラウザと Vite プラグイン（Node）の両方から読むので、Node 固有の API を使わない。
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

export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export class BlogValidationError extends Error {}

function toList(value: unknown): string[] {
  if (value === undefined || value === null) return []
  if (Array.isArray(value)) return value.map(String)
  return String(value)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

function toDate(value: unknown): string | undefined {
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  if (typeof value === 'string' && DATE_PATTERN.test(value)) return value
  return undefined
}

/** Markdown ファイル1つを読み、検証して記事にする。問題があれば `BlogValidationError` を投げる */
export function parsePost(
  raw: string,
  slug: string,
  lang: BlogLang,
  knownTopics?: readonly string[],
): BlogPost {
  const where = `src/content/blog/${lang}/${slug}.md`
  const fail = (msg: string): never => {
    throw new BlogValidationError(`[blog] ${where}: ${msg}`)
  }
  if (!SLUG_PATTERN.test(slug)) fail('ファイル名は英小文字・数字・ハイフンのみ (slug)')

  const { attributes, body } = frontMatter<Record<string, unknown>>(raw)
  const a = attributes

  const title = typeof a.title === 'string' ? a.title.trim() : fail('title がない')
  const description = typeof a.description === 'string' ? a.description.trim() : fail('description がない')
  if (description.length > 200) fail('description は200字以内')

  const category = a.category as BlogCategory
  if (!BLOG_CATEGORIES.includes(category)) fail(`category は ${BLOG_CATEGORIES.join(' / ')} のいずれか`)

  const publishedAt = toDate(a.publishedAt) ?? fail('publishedAt は YYYY-MM-DD')
  const updatedAt = a.updatedAt === undefined ? publishedAt : (toDate(a.updatedAt) ?? fail('updatedAt は YYYY-MM-DD'))

  const tags = toList(a.tags)
  if (tags.length > 5) fail('tags は5件まで')
  for (const tag of tags) {
    if (!(tag in TAG_LABELS)) fail(`未登録のタグ "${tag}"。src/lib/blog/schema.ts の TAG_LABELS に足すか、別のタグを使う`)
  }

  const topics = toList(a.topics)
  if (knownTopics) {
    for (const topic of topics) {
      if (!knownTopics.includes(topic)) fail(`topics の "${topic}" は src/features/registry.ts に無い`)
    }
  }

  // 本文先頭の `# タイトル` は title から <h1> を出すので落とす
  const cleaned = body.replace(/^\s*#\s+[^\n]*\n/, '').trim()
  if (!cleaned) fail('本文が空')

  return { slug, lang, title, description, category, tags, publishedAt, updatedAt, topics, body: cleaned }
}

/** `src/content/blog/<lang>/<slug>.md` 形式のパスから lang と slug を取り出す */
export function parsePostPath(path: string): { lang: BlogLang; slug: string } | null {
  const m = path.match(/content\/blog\/(ja|en)\/([^/]+)\.md$/)
  if (!m) return null
  return { lang: m[1] as BlogLang, slug: m[2] }
}

/** 日英が対で揃っているかを検証する */
export function assertPairs(posts: BlogPost[]): void {
  const ja = new Set(posts.filter((p) => p.lang === 'ja').map((p) => p.slug))
  const en = new Set(posts.filter((p) => p.lang === 'en').map((p) => p.slug))
  const missing: string[] = []
  for (const s of ja) if (!en.has(s)) missing.push(`en/${s}.md`)
  for (const s of en) if (!ja.has(s)) missing.push(`ja/${s}.md`)
  if (missing.length) {
    throw new BlogValidationError(`[blog] 日英の対が欠けています: ${missing.join(', ')}`)
  }
}

export function sortByNewest(posts: BlogPost[]): BlogPost[] {
  return [...posts].sort((a, b) =>
    a.publishedAt === b.publishedAt ? a.slug.localeCompare(b.slug) : b.publishedAt.localeCompare(a.publishedAt),
  )
}
