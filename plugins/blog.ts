import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import {
  assertPairs,
  CATEGORY_LABELS,
  parsePost,
  sortByNewest,
  type BlogLang,
  type BlogPost,
} from '../src/lib/blog/schema.ts'
import { renderMarkdown } from '../src/lib/blog/markdown.ts'

const VIRTUAL_ID = 'virtual:blog-posts'
const RESOLVED_VIRTUAL_ID = '\0' + VIRTUAL_ID

/**
 * ブログのビルド時処理。
 *
 * 1. 全記事の front matter を検証する（壊れていればビルド・開発サーバーを落とす）
 * 2. `sitemap.xml` / `robots.txt` / `blog/feed.xml` / `en/blog/feed.xml` を書き出す
 * 3. 検証・描画済みの記事を `virtual:blog-posts` としてクライアントへ渡す
 *    （front matter パーサと markdown-it をブラウザのバンドルに入れない）
 * 4. 記事ごとに `<title>` / description / canonical / OGP を差し替えた HTML を
 *    `blog/<slug>/index.html` に書き出す（JS を実行しないクローラや SNS カード向け）
 */

const ROOT = path.resolve(import.meta.dirname, '..')
const CONTENT_DIR = path.join(ROOT, 'src/content/blog')
const REGISTRY = path.join(ROOT, 'src/features/registry.ts')

function siteUrl(): string {
  return (process.env.VITE_SITE_URL ?? 'https://computer-science-lab.trace-effect.workers.dev').replace(/\/$/, '')
}

function readTopicIds(): string[] {
  const src = fs.readFileSync(REGISTRY, 'utf8')
  return [...src.matchAll(/^\s{4}id: '([a-z0-9-]+)'/gm)].map((m) => m[1])
}

export function loadAllPosts(): BlogPost[] {
  const topics = readTopicIds()
  const posts: BlogPost[] = []
  for (const lang of ['ja', 'en'] as BlogLang[]) {
    const dir = path.join(CONTENT_DIR, lang)
    if (!fs.existsSync(dir)) continue
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith('.md')) continue
      const raw = fs.readFileSync(path.join(dir, file), 'utf8')
      posts.push(parsePost(raw, file.replace(/\.md$/, ''), lang, topics))
    }
  }
  assertPairs(posts)
  return sortByNewest(posts)
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const postPath = (p: BlogPost) => (p.lang === 'ja' ? `/blog/${p.slug}` : `/en/blog/${p.slug}`)

function sitemap(posts: BlogPost[], topicIds: string[]): string {
  const base = siteUrl()
  const pages = ['/', '/learn', '/blog', ...topicIds.map((id) => `/learn/${id}`)]
  const urls: { loc: string; lastmod?: string; alt: { ja: string; en: string } }[] = []
  for (const p of pages) {
    const en = p === '/' ? '/en' : `/en${p}`
    urls.push({ loc: p, alt: { ja: p, en } }, { loc: en, alt: { ja: p, en } })
  }
  for (const post of posts) {
    urls.push({
      loc: postPath(post),
      lastmod: post.updatedAt,
      alt: { ja: `/blog/${post.slug}`, en: `/en/blog/${post.slug}` },
    })
  }
  const body = urls
    .map(
      (u) => `  <url>
    <loc>${base}${u.loc}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}
    <xhtml:link rel="alternate" hreflang="ja" href="${base}${u.alt.ja}"/>
    <xhtml:link rel="alternate" hreflang="en" href="${base}${u.alt.en}"/>
  </url>`,
    )
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${body}
</urlset>
`
}

function feed(posts: BlogPost[], lang: BlogLang): string {
  const base = siteUrl()
  const list = posts.filter((p) => p.lang === lang)
  const blogUrl = `${base}${lang === 'ja' ? '/blog' : '/en/blog'}`
  const items = list
    .map(
      (p) => `    <item>
      <title>${esc(p.title)}</title>
      <link>${base}${postPath(p)}</link>
      <guid>${base}${postPath(p)}</guid>
      <pubDate>${new Date(`${p.publishedAt}T00:00:00Z`).toUTCString()}</pubDate>
      <category>${esc(CATEGORY_LABELS[p.category][lang])}</category>
      <description>${esc(p.description)}</description>
    </item>`,
    )
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Computer Science Lab Blog</title>
    <link>${blogUrl}</link>
    <description>${lang === 'ja' ? 'コンピュータサイエンスの解説記事' : 'Articles explaining computer science'}</description>
    <language>${lang}</language>
${items}
  </channel>
</rss>
`
}

function postHtml(template: string, post: BlogPost): string {
  const base = siteUrl()
  const url = `${base}${postPath(post)}`
  const title = `${post.title} | Computer Science Lab`
  const head = [
    `<link rel="canonical" href="${url}" />`,
    `<link rel="alternate" hreflang="ja" href="${base}/blog/${post.slug}" />`,
    `<link rel="alternate" hreflang="en" href="${base}/en/blog/${post.slug}" />`,
    `<link rel="alternate" type="application/rss+xml" href="${base}${post.lang === 'ja' ? '/blog' : '/en/blog'}/feed.xml" />`,
    `<meta property="og:type" content="article" />`,
    `<meta property="og:title" content="${esc(post.title)}" />`,
    `<meta property="og:description" content="${esc(post.description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta name="twitter:card" content="summary" />`,
    `<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.description,
      datePublished: post.publishedAt,
      dateModified: post.updatedAt,
      inLanguage: post.lang,
      mainEntityOfPage: url,
    }).replace(/</g, '\\u003c')}</script>`,
  ].join('\n    ')
  return template
    .replace(/<html lang="[^"]*"/, `<html lang="${post.lang}"`)
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(post.description)}" />`)
    .replace('</head>', `    ${head}\n  </head>`)
}

export function blogPlugin(): Plugin {
  return {
    name: 'csl-blog',
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_VIRTUAL_ID
    },
    load(id) {
      if (id !== RESOLVED_VIRTUAL_ID) return
      const rendered = loadAllPosts().map(({ body, ...meta }) => ({ ...meta, ...renderMarkdown(body) }))
      return `export default ${JSON.stringify(rendered)}`
    },
    buildStart() {
      // 検証だけ先に走らせ、壊れた記事があればここで落とす
      loadAllPosts()
      this.addWatchFile(CONTENT_DIR)
    },
    configureServer(server) {
      // Markdown を保存したら検証し直し、全体リロードする
      server.watcher.add(CONTENT_DIR)
      const onChange = (file: string) => {
        if (file.startsWith(CONTENT_DIR) && file.endsWith('.md')) {
          try {
            loadAllPosts()
          } catch (e) {
            server.config.logger.error(String(e instanceof Error ? e.message : e))
          }
          const mod = server.moduleGraph.getModuleById(RESOLVED_VIRTUAL_ID)
          if (mod) server.moduleGraph.invalidateModule(mod)
          server.ws.send({ type: 'full-reload' })
        }
      }
      server.watcher.on('change', onChange)
      server.watcher.on('add', onChange)
      server.watcher.on('unlink', onChange)
    },
    generateBundle() {
      const posts = loadAllPosts()
      const topicIds = readTopicIds()
      const emit = (fileName: string, source: string) => this.emitFile({ type: 'asset', fileName, source })
      emit('sitemap.xml', sitemap(posts, topicIds))
      emit('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl()}/sitemap.xml\n`)
      emit('blog/feed.xml', feed(posts, 'ja'))
      emit('en/blog/feed.xml', feed(posts, 'en'))
    },
    writeBundle(options) {
      // index.html は Vite が書き出した後に読む（ハッシュ付きの script / css を含んだもの）
      const outDir = options.dir ?? path.join(ROOT, 'dist')
      const template = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8')
      for (const post of loadAllPosts()) {
        const dir = path.join(outDir, postPath(post).slice(1))
        fs.mkdirSync(dir, { recursive: true })
        fs.writeFileSync(path.join(dir, 'index.html'), postHtml(template, post))
      }
    },
  }
}
