import posts from 'virtual:blog-posts'
import type { BlogLang, RenderedPost } from './taxonomy'

/**
 * 記事一覧。検証と Markdown → HTML の変換はビルド時に `plugins/blog.ts` が済ませ、
 * 新しい順に並べた結果を `virtual:blog-posts` として渡してくる。
 */
export function getPosts(lang: BlogLang): RenderedPost[] {
  return posts.filter((p) => p.lang === lang)
}

export function getPost(lang: BlogLang, slug: string): RenderedPost | undefined {
  return posts.find((p) => p.lang === lang && p.slug === slug)
}

/** 同じタグ・カテゴリ・トピックが多い順に関連記事を返す */
export function getRelatedPosts(post: RenderedPost, limit = 3): RenderedPost[] {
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
export function getPostsForTopic(lang: BlogLang, topicId: string): RenderedPost[] {
  return getPosts(lang).filter((p) => p.topics.includes(topicId))
}
