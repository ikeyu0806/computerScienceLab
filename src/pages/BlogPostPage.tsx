import type { MouseEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useI18n } from '../i18n'
import { getPost, getRelatedPosts } from '../lib/blog/posts'
import { CATEGORY_LABELS, TAG_LABELS } from '../lib/blog/taxonomy'
import { findTopic } from '../features/registry'
import { Badge, Container } from '../components/ui'
import { useDocumentMeta } from '../lib/useDocumentTitle'
import { NotFoundPage } from './NotFoundPage'
import { formatDate, PostCard, TopicCard } from './cards'

export function BlogPostPage() {
  const { slug = '' } = useParams()
  const { t, to, lang } = useI18n()
  const navigate = useNavigate()
  const post = getPost(lang, slug)
  useDocumentMeta(post?.title ?? '', post?.description)
  if (!post) return <NotFoundPage />

  // 本文中のサイト内リンク（/learn/... など）はページ再読み込みせずに遷移する
  const onBodyClick = (e: MouseEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const anchor = (e.target as HTMLElement).closest('a')
    const href = anchor?.getAttribute('href')
    if (!href || !href.startsWith('/') || href.startsWith('//')) return
    e.preventDefault()
    navigate(href)
  }

  const related = getRelatedPosts(post)
  const topics = post.topics.map(findTopic).filter((x) => x !== undefined)

  return (
    <Container>
      <nav className="pt-6 text-sm text-slate-500">
        <Link to={to('/blog')} className="hover:underline">
          {t('navBlog')}
        </Link>{' '}
        /{' '}
        <Link to={to(`/blog/category/${post.category}`)} className="hover:underline">
          {CATEGORY_LABELS[post.category][lang]}
        </Link>
      </nav>
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_14rem] lg:gap-12">
        <article className="min-w-0">
          <header className="py-8">
            <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{post.title}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-slate-500">
              <span>
                {t('published')}: <time dateTime={post.publishedAt}>{formatDate(post.publishedAt, lang)}</time>
              </span>
              {post.updatedAt !== post.publishedAt && (
                <span>
                  {t('updated')}: <time dateTime={post.updatedAt}>{formatDate(post.updatedAt, lang)}</time>
                </span>
              )}
              {post.tags.map((tag) => (
                <Link key={tag} to={to(`/blog/tag/${tag}`)}>
                  <Badge>#{TAG_LABELS[tag][lang]}</Badge>
                </Link>
              ))}
            </div>
          </header>
          <div
            className="prose prose-slate max-w-none dark:prose-invert prose-headings:scroll-mt-20 prose-a:text-indigo-600 dark:prose-a:text-indigo-400 prose-table:text-sm prose-code:rounded prose-code:bg-slate-100 prose-code:px-1 prose-code:py-0.5 prose-code:font-normal prose-code:before:content-none prose-code:after:content-none dark:prose-code:bg-slate-800 prose-pre:bg-slate-900"
            onClick={onBodyClick}
            dangerouslySetInnerHTML={{ __html: post.html }}
          />
        </article>
        {post.toc.length >= 3 && (
          <aside className="hidden lg:block">
            <div className="sticky top-20 py-8">
              <p className="mb-2 text-sm font-semibold">{t('toc')}</p>
              <ol className="space-y-1.5 border-l border-slate-200 text-sm dark:border-slate-800">
                {post.toc.map((item) => (
                  <li key={item.id}>
                    <a href={`#${item.id}`} className="-ml-px block border-l border-transparent pl-3 text-slate-600 hover:border-indigo-500 hover:text-indigo-600 dark:text-slate-400">
                      {item.text}
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        )}
      </div>

      {topics.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-4 text-xl font-bold">{t('relatedTopics')}</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {topics.map((topic) => (
              <TopicCard key={topic.id} topic={topic} />
            ))}
          </div>
        </section>
      )}
      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 text-xl font-bold">{t('relatedPosts')}</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((p) => (
              <PostCard key={p.slug} post={p} />
            ))}
          </div>
        </section>
      )}
    </Container>
  )
}
