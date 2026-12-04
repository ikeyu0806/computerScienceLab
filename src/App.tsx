import { Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import type { Lang } from './i18n'
import { HomePage } from './pages/HomePage'
import { LearnIndexPage } from './pages/LearnIndexPage'
import { TopicPage } from './pages/TopicPage'
import { BlogIndexPage } from './pages/BlogIndexPage'
import { BlogPostPage } from './pages/BlogPostPage'
import { NotFoundPage } from './pages/NotFoundPage'

/** 日本語は `/`、英語は `/en` 配下。同じページ構成を両方に張る */
function localeRoutes(lang: Lang) {
  return (
    <Route key={lang} path={lang === 'ja' ? '/' : '/en'} element={<Layout lang={lang} />}>
      <Route index element={<HomePage />} />
      <Route path="learn" element={<LearnIndexPage />} />
      <Route path="learn/:topicId" element={<TopicPage />} />
      <Route path="blog" element={<BlogIndexPage />} />
      <Route path="blog/category/:category" element={<BlogIndexPage />} />
      <Route path="blog/tag/:tag" element={<BlogIndexPage />} />
      <Route path="blog/:slug" element={<BlogPostPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  )
}

export default function App() {
  return <Routes>{(['ja', 'en'] as Lang[]).map(localeRoutes)}</Routes>
}
