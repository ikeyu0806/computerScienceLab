import { useI18n } from '../../i18n'
import { Panel } from '../../components/ui'

/** TODO: 可視化を実装する（スタブ） */
export default function DynamicProgrammingPage() {
  const { tr } = useI18n()
  return <Panel>{tr({ ja: '準備中です。', en: 'Coming soon.' })}</Panel>
}
