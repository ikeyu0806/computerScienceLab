import { Link } from 'react-router'
import { useI18n } from '../i18n'
import { Container } from '../components/ui'
import { useDocumentMeta } from '../lib/useDocumentTitle'

export function NotFoundPage() {
  const { t, to } = useI18n()
  useDocumentMeta(t('notFoundTitle'))
  return (
    <Container className="py-24 text-center">
      <p className="text-6xl font-bold text-indigo-600">404</p>
      <h1 className="mt-4 text-2xl font-bold">{t('notFoundTitle')}</h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">{t('notFoundBody')}</p>
      <Link to={to('/')} className="mt-6 inline-block text-indigo-600 hover:underline dark:text-indigo-400">
        {t('backHome')}
      </Link>
    </Container>
  )
}
