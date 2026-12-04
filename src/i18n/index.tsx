import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { dictionary, type DictKey } from './dictionary'

export type Lang = 'ja' | 'en'
export const LANGS: Lang[] = ['ja', 'en']

/** 日英の文字列ペア。画面に出す文言はすべてこの形で持つ。 */
export type Localized<T = string> = { ja: T; en: T }

interface I18nValue {
  lang: Lang
  /** 共通辞書（ナビゲーションなど）のキーを引く */
  t: (key: DictKey) => string
  /** ページ固有の文言をその場で日英ペアとして書くためのヘルパー */
  tr: <T>(value: Localized<T>) => T
  /** 現在の言語に合わせたパスを返す。`path` は言語プレフィックスなしで `/learn/sorting` のように渡す */
  to: (path: string) => string
}

const I18nContext = createContext<I18nValue | null>(null)

/** 日本語はプレフィックスなし、英語は `/en` を付ける */
export function localePath(lang: Lang, path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`
  if (lang === 'ja') return clean
  return clean === '/' ? '/en' : `/en${clean}`
}

/** 現在のパスから言語プレフィックスを外す */
export function stripLocale(pathname: string): string {
  if (pathname === '/en') return '/'
  if (pathname.startsWith('/en/')) return pathname.slice(3)
  return pathname
}

export function I18nProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const value = useMemo<I18nValue>(
    () => ({
      lang,
      t: (key) => dictionary[key][lang],
      tr: (v) => v[lang],
      to: (path) => localePath(lang, path),
    }),
    [lang],
  )
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider')
  return ctx
}
