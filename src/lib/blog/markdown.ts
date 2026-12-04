import MarkdownIt from 'markdown-it'

export interface TocItem {
  id: string
  text: string
}

/**
 * 記事本文の Markdown を HTML にする。**生 HTML は書けない（`html: false`）。**
 * 表・コード・リンクは Markdown で書く。外部リンクは別タブで開く。
 */
const md = new MarkdownIt({ html: false, linkify: true, typographer: false })

function slugifyHeading(text: string, used: Map<string, number>): string {
  const base =
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  const n = used.get(base) ?? 0
  used.set(base, n + 1)
  return n === 0 ? base : `${base}-${n}`
}

export function renderMarkdown(source: string): { html: string; toc: TocItem[] } {
  const tokens = md.parse(source, {})
  const used = new Map<string, number>()
  const toc: TocItem[] = []

  tokens.forEach((token, i) => {
    if (token.type === 'heading_open' && (token.tag === 'h2' || token.tag === 'h3')) {
      const inline = tokens[i + 1]
      const text = inline?.children?.map((c) => c.content).join('') ?? ''
      const id = slugifyHeading(text, used)
      token.attrSet('id', id)
      if (token.tag === 'h2') toc.push({ id, text })
    }
    if (token.type === 'inline' && token.children) {
      for (const child of token.children) {
        if (child.type === 'link_open') {
          const href = String(child.attrGet('href') ?? '')
          if (/^https?:\/\//.test(href)) {
            child.attrSet('target', '_blank')
            child.attrSet('rel', 'noopener noreferrer')
          }
        }
      }
    }
  })

  return { html: md.renderer.render(tokens, md.options, {}), toc }
}
