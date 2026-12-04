import { Link } from 'react-router'
import { useI18n } from '../i18n'
import { TOPICS } from '../features/registry'
import { getPosts } from '../lib/blog/posts'
import { Container } from '../components/ui'
import { useDocumentMeta } from '../lib/useDocumentTitle'
import { PostCard, TopicCard } from './cards'

export function HomePage() {
  const { t, tr, to, lang } = useI18n()
  useDocumentMeta('', t('siteTagline'))
  const posts = getPosts(lang).slice(0, 3)

  return (
    <>
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-br from-indigo-50 via-white to-sky-50 dark:border-slate-800 dark:from-slate-900 dark:via-slate-950 dark:to-indigo-950">
        <Container className="py-20 sm:py-28">
          <p className="text-sm font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
            Computer Science Lab
          </p>
          <h1 className="mt-3 max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">{t('siteTagline')}</h1>
          <p className="mt-6 max-w-2xl text-lg text-slate-600 dark:text-slate-400">
            {tr({
              ja: 'アルゴリズムが1手ずつ動く様子、ニューラルネットが学習していく過程、パケットがインターネットを旅する経路、パスキーの署名の流れ。教科書の図を、触って動かせるビジュアルにしました。',
              en: 'Watch algorithms move one step at a time, neural networks learn, packets travel across the internet, and passkeys sign challenges. Textbook diagrams, turned into visuals you can touch.',
            })}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={to('/learn')} className="rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white shadow hover:bg-indigo-500">
              {t('allTopics')} →
            </Link>
            <Link
              to={to('/blog')}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {t('navBlog')}
            </Link>
          </div>
        </Container>
      </section>

      <Container className="py-14">
        <div className="mb-6 flex items-end justify-between">
          <h2 className="text-2xl font-bold">{t('navLearn')}</h2>
          <Link to={to('/learn')} className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">
            {t('allTopics')} →
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {TOPICS.slice(0, 6).map((topic) => (
            <TopicCard key={topic.id} topic={topic} />
          ))}
        </div>
      </Container>

      {posts.length > 0 && (
        <Container className="py-6">
          <div className="mb-6 flex items-end justify-between">
            <h2 className="text-2xl font-bold">{t('latestPosts')}</h2>
            <Link to={to('/blog')} className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">
              {t('allPosts')} →
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <PostCard key={post.slug} post={post} />
            ))}
          </div>
        </Container>
      )}
    </>
  )
}
