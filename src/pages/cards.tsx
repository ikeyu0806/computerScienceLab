import { Link } from 'react-router'
import { useI18n } from '../i18n'
import { TOPIC_CATEGORIES, type Topic } from '../features/registry'
import { CATEGORY_LABELS, TAG_LABELS, type RenderedPost } from '../lib/blog/taxonomy'
import { Badge } from '../components/ui'

const CATEGORY_ACCENT: Record<Topic['category'], string> = {
  algorithms: 'from-indigo-500 to-violet-500',
  'machine-learning': 'from-pink-500 to-orange-400',
  networking: 'from-sky-500 to-emerald-400',
  security: 'from-amber-500 to-red-500',
  graphics: 'from-teal-500 to-cyan-400',
}

export function TopicCard({ topic }: { topic: Topic }) {
  const { tr, to } = useI18n()
  return (
    <Link
      to={to(`/learn/${topic.id}`)}
      className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
    >
      <div className={`h-1.5 bg-gradient-to-r ${CATEGORY_ACCENT[topic.category]}`} />
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {tr(TOPIC_CATEGORIES[topic.category])}
        </p>
        <h3 className="mt-1 text-lg font-semibold group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
          {tr(topic.title)}
        </h3>
        <p className="mt-2 flex-1 text-sm text-slate-600 dark:text-slate-400">{tr(topic.summary)}</p>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {topic.tech.map((t) => (
            <Badge key={t}>{t}</Badge>
          ))}
        </div>
      </div>
    </Link>
  )
}

export function formatDate(date: string, lang: 'ja' | 'en'): string {
  const d = new Date(`${date}T00:00:00`)
  return d.toLocaleDateString(lang === 'ja' ? 'ja-JP' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

export function PostCard({ post }: { post: RenderedPost }) {
  const { lang, to } = useI18n()
  return (
    <article className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Link to={to(`/blog/category/${post.category}`)} className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
          {CATEGORY_LABELS[post.category][lang]}
        </Link>
        <span>·</span>
        <time dateTime={post.publishedAt}>{formatDate(post.publishedAt, lang)}</time>
      </div>
      <h3 className="mt-2 text-lg font-semibold leading-snug">
        <Link to={to(`/blog/${post.slug}`)} className="hover:text-indigo-600 dark:hover:text-indigo-400">
          {post.title}
        </Link>
      </h3>
      <p className="mt-2 flex-1 text-sm text-slate-600 dark:text-slate-400">{post.description}</p>
      {post.tags.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {post.tags.map((tag) => (
            <Link key={tag} to={to(`/blog/tag/${tag}`)}>
              <Badge>#{TAG_LABELS[tag][lang]}</Badge>
            </Link>
          ))}
        </div>
      )}
    </article>
  )
}
