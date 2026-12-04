import { TOPICS } from '../../features/registry'
import { assertPairs, parsePost, parsePostPath, sortByNewest, type BlogLang, type BlogPost } from './schema'

const files = import.meta.glob('/src/content/blog/*/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const topicIds = TOPICS.map((t) => t.id)

const ALL_POSTS: BlogPost[] = Object.entries(files).flatMap(([path, raw]) => {
  const meta = parsePostPath(path)
  if (!meta) return []
  return [parsePost(raw, meta.slug, meta.lang, topicIds)]
})
assertPairs(ALL_POSTS)

const SORTED = sortByNewest(ALL_POSTS)

export function getPosts(lang: BlogLang): BlogPost[] {
  return SORTED.filter((p) => p.lang === lang)
}

export function getPost(lang: BlogLang, slug: string): BlogPost | undefined {
  return SORTED.find((p) => p.lang === lang && p.slug === slug)
}

/** 同じタグ・カテゴリ・トピックが多い順に関連記事を返す */
export function getRelatedPosts(post: BlogPost, limit = 3): BlogPost[] {
  return getPosts(post.lang)
    .filter((p) => p.slug !== post.slug)
    .map((p) => {
      let score = 0
      if (p.category === post.category) score += 2
      score += p.tags.filter((t) => post.tags.includes(t)).length * 3
      score += p.topics.filter((t) => post.topics.includes(t)).length * 3
      return { p, score }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.p)
}

/** 可視化ページから、そのトピックを扱う記事を引く */
export function getPostsForTopic(lang: BlogLang, topicId: string): BlogPost[] {
  return getPosts(lang).filter((p) => p.topics.includes(topicId))
}
