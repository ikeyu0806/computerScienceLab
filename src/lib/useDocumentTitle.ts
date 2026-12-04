import { useEffect } from 'react'

/** SPA 内の遷移でも `<title>` と meta description を追従させる */
export function useDocumentMeta(title: string, description?: string) {
  useEffect(() => {
    document.title = title ? `${title} | Computer Science Lab` : 'Computer Science Lab'
    if (description) {
      document.querySelector('meta[name="description"]')?.setAttribute('content', description)
    }
  }, [title, description])
}
