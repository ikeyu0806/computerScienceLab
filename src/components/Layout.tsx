import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useEffect } from 'react'
import { I18nProvider, localePath, stripLocale, useI18n, type Lang } from '../i18n'

function Header() {
  const { t, to, lang } = useI18n()
  const { pathname } = useLocation()
  const otherLang: Lang = lang === 'ja' ? 'en' : 'ja'
  const switchHref = localePath(otherLang, stripLocale(pathname))
  const navClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm font-medium sm:px-3 transition-colors ${
      isActive
        ? 'bg-indigo-600 text-white'
        : 'text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800'
    }`

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 sm:gap-4">
        <Link to={to('/')} className="flex min-w-0 items-center gap-2 font-semibold tracking-tight">
          <img src="/favicon.svg" alt="" className="h-7 w-7 shrink-0" />
          <span className="truncate">{t('siteName')}</span>
        </Link>
        <nav className="ml-auto flex shrink-0 items-center gap-1">
          <NavLink to={to('/learn')} className={navClass}>
            {t('navLearn')}
          </NavLink>
          <NavLink to={to('/blog')} className={navClass}>
            {t('navBlog')}
          </NavLink>
          <Link
            to={switchHref}
            hrefLang={otherLang}
            className="ml-1 whitespace-nowrap rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {t('switchLang')}
          </Link>
        </nav>
      </div>
    </header>
  )
}

function Footer() {
  const { t } = useI18n()
  return (
    <footer className="mt-24 border-t border-slate-200 py-8 text-center text-sm text-slate-500 dark:border-slate-800">
      <p>
        {t('siteName')} — {t('footerNote')}
      </p>
    </footer>
  )
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export function Layout({ lang }: { lang: Lang }) {
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  return (
    <I18nProvider lang={lang}>
      <ScrollToTop />
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1">
          <Outlet />
        </main>
        <Footer />
      </div>
    </I18nProvider>
  )
}
