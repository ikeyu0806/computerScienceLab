import { Link, useParams } from 'react-router'
import { useI18n } from '../i18n'
import { getPosts } from '../lib/blog/posts'
import { BLOG_CATEGORIES, CATEGORY_LABELS, TAG_LABELS, type BlogCategory } from '../lib/blog/taxonomy'
import { Container, PageHeader } from '../components/ui'
import { useDocumentMeta } from '../lib/useDocumentTitle'
import { NotFoundPage } from './NotFoundPage'
import { PostCard } from './cards'

/** `/blog`, `/blog/category/:category`, `/blog/tag/:tag` を兼ねる一覧 */
export function BlogIndexPage() {
  const { category, tag } = useParams()
  const { t, tr, to, lang } = useI18n()
  const all = getPosts(lang)

  const invalid =
    (category !== undefined && !BLOG_CATEGORIES.includes(category as BlogCategory)) ||
    (tag !== undefined && !(tag in TAG_LABELS))

  const posts = all.filter((p) => (category ? p.category === category : true) && (tag ? p.tags.includes(tag) : true))
  const heading = category
    ? `${t('postsInCategory')}: ${CATEGORY_LABELS[category as BlogCategory]?.[lang] ?? category}`
    : tag
      ? `${t('postsWithTag')}: #${TAG_LABELS[tag]?.[lang] ?? tag}`
      : t('allPosts')
  const lead = tr({
    ja: 'コンピュータサイエンスの新しい話題と基礎を、図と一次情報で解説します。',
    en: 'New topics and fundamentals in computer science, explained with diagrams and primary sources.',
  })
  useDocumentMeta(heading, lead)
  if (invalid) return <NotFoundPage />

  const usedCategories = BLOG_CATEGORIES.filter((c) => all.some((p) => p.category === c))
  const chip = (active: boolean) =>
    `rounded-full px-3 py-1 text-sm ${
      active
        ? 'bg-indigo-600 text-white'
        : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'
    }`

  return (
    <Container>
      <PageHeader eyebrow={t('navBlog')} title={heading} lead={lead} />
      <div className="mb-8 flex flex-wrap gap-2">
        <Link to={to('/blog')} className={chip(!category && !tag)}>
          {t('allPosts')}
        </Link>
        {usedCategories.map((c) => (
          <Link key={c} to={to(`/blog/category/${c}`)} className={chip(category === c)}>
            {CATEGORY_LABELS[c][lang]}
          </Link>
        ))}
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => (
          <PostCard key={post.slug} post={post} />
        ))}
      </div>
      <p className="mt-10 text-sm text-slate-500">
        <a href={lang === 'ja' ? '/blog/feed.xml' : '/en/blog/feed.xml'} className="hover:underline">
          RSS
        </a>
      </p>
    </Container>
  )
}
