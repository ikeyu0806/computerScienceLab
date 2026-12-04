import { useI18n } from '../i18n'
import { TOPIC_CATEGORIES, TOPICS, type TopicCategory } from '../features/registry'
import { Container, PageHeader } from '../components/ui'
import { useDocumentMeta } from '../lib/useDocumentTitle'
import { TopicCard } from './cards'

export function LearnIndexPage() {
  const { t, tr } = useI18n()
  const lead = tr({
    ja: '気になるトピックを選んで、動かしながら仕組みを確かめましょう。',
    en: 'Pick a topic and explore how it works by playing with it.',
  })
  useDocumentMeta(t('navLearn'), lead)
  const categories = Object.keys(TOPIC_CATEGORIES) as TopicCategory[]

  return (
    <Container>
      <PageHeader eyebrow={t('navLearn')} title={t('allTopics')} lead={lead} />
      {categories.map((cat) => {
        const topics = TOPICS.filter((topic) => topic.category === cat)
        if (topics.length === 0) return null
        return (
          <section key={cat} className="mb-12">
            <h2 className="mb-4 text-xl font-bold">{tr(TOPIC_CATEGORIES[cat])}</h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {topics.map((topic) => (
                <TopicCard key={topic.id} topic={topic} />
              ))}
            </div>
          </section>
        )
      })}
    </Container>
  )
}
