import { Suspense } from 'react'
import { Link, useParams } from 'react-router'
import { useI18n } from '../i18n'
import { findTopic, TOPIC_CATEGORIES } from '../features/registry'
import { getPostsForTopic } from '../lib/blog/posts'
import { Container, PageHeader } from '../components/ui'
import { useDocumentMeta } from '../lib/useDocumentTitle'
import { NotFoundPage } from './NotFoundPage'
import { PostCard } from './cards'

/** `/learn/:topicId`。見出しと関連記事はここで出し、可視化本体は各 feature が描く */
export function TopicPage() {
  const { topicId = '' } = useParams()
  const { t, tr, to, lang } = useI18n()
  const topic = findTopic(topicId)
  useDocumentMeta(topic ? tr(topic.title) : '', topic ? tr(topic.summary) : undefined)
  if (!topic) return <NotFoundPage />

  const Component = topic.component
  const posts = getPostsForTopic(lang, topic.id)

  return (
    <Container>
      <nav className="pt-6 text-sm text-slate-500">
        <Link to={to('/learn')} className="hover:underline">
          {t('navLearn')}
        </Link>{' '}
        / {tr(TOPIC_CATEGORIES[topic.category])}
      </nav>
      <PageHeader title={tr(topic.title)} lead={tr(topic.summary)} />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />}>
        <Component />
      </Suspense>
      {posts.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-4 text-xl font-bold">{t('relatedPosts')}</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <PostCard key={post.slug} post={post} />
            ))}
          </div>
        </section>
      )}
    </Container>
  )
}
