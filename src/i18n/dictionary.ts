/** サイト共通の文言。ページ固有の文言はページ側で `tr({ ja, en })` を使って書く。 */
export const dictionary = {
  siteName: { ja: 'Computer Science Lab', en: 'Computer Science Lab' },
  siteTagline: {
    ja: '動かして分かる、コンピュータサイエンス',
    en: 'Computer science you can see and play with',
  },
  navLearn: { ja: '学ぶ', en: 'Learn' },
  navBlog: { ja: 'ブログ', en: 'Blog' },
  navHome: { ja: 'ホーム', en: 'Home' },
  switchLang: { ja: 'English', en: '日本語' },
  readMore: { ja: '続きを読む', en: 'Read more' },
  openVisualizer: { ja: '可視化を開く', en: 'Open visualizer' },
  allTopics: { ja: 'すべてのトピック', en: 'All topics' },
  latestPosts: { ja: '最新の記事', en: 'Latest posts' },
  allPosts: { ja: 'すべての記事', en: 'All posts' },
  published: { ja: '公開', en: 'Published' },
  updated: { ja: '更新', en: 'Updated' },
  toc: { ja: '目次', en: 'Contents' },
  relatedPosts: { ja: '関連記事', en: 'Related posts' },
  relatedTopics: { ja: '関連する可視化', en: 'Related visualizations' },
  notFoundTitle: { ja: 'ページが見つかりません', en: 'Page not found' },
  notFoundBody: {
    ja: 'URLが間違っているか、ページが移動した可能性があります。',
    en: 'The URL may be wrong or the page may have moved.',
  },
  backHome: { ja: 'トップへ戻る', en: 'Back to home' },
  play: { ja: '再生', en: 'Play' },
  pause: { ja: '一時停止', en: 'Pause' },
  step: { ja: '1ステップ進む', en: 'Step forward' },
  stepBack: { ja: '1ステップ戻る', en: 'Step back' },
  reset: { ja: 'リセット', en: 'Reset' },
  speed: { ja: '速度', en: 'Speed' },
  category: { ja: 'カテゴリ', en: 'Category' },
  tags: { ja: 'タグ', en: 'Tags' },
  postsInCategory: { ja: 'カテゴリの記事', en: 'Posts in category' },
  postsWithTag: { ja: 'タグの記事', en: 'Posts tagged' },
  footerNote: {
    ja: '学習目的のビジュアル解説サイトです。',
    en: 'An interactive, visual guide to computer science.',
  },
} as const

export type DictKey = keyof typeof dictionary
