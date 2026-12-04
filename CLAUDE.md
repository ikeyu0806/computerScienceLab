# Computer Science Lab

アルゴリズム・機械学習・インターネット・認証の仕組みを可視化して学ぶ、フロントエンドのみの学習サイトと、CS 解説ブログ。

## 技術スタック

- React 19 + Vite + TypeScript、ルーティングは `react-router`
- スタイルは Tailwind CSS v4（`@tailwindcss/vite`、記事本文は `@tailwindcss/typography`）
- 3D は three.js / `@react-three/fiber` / `@react-three/drei`、グラフは recharts、低レベルな図は d3 か素の SVG
- デプロイは Cloudflare Workers の静的アセット配信（`wrangler.jsonc`、`npm run deploy`）

## 作業の進め方

- **複数ファイルにまたがる実装は `.claude/skills/lead-and-delegate` に従う。** 上位モデル（Opus）が設計・指揮・レビュー、Sonnet サブエージェントが実装、作業単位ごとに git commit。
- **ブログ記事を書くときは `.claude/skills/blog-write` に従う。**
- 検証: `npm run build`（型チェック + ビルド + 記事の検証）、`npm run lint`、`npm run test`

## ディレクトリ

| パス | 中身 |
| --- | --- |
| `src/features/registry.ts` | 学習トピック（可視化ページ）の一覧。**ページを増やしたらここに1件足す** |
| `src/features/<id>/` | 各可視化ページ。`default export` のコンポーネントを1つ持つ |
| `src/components/` | 共通部品。`ui.tsx`（Panel / Button / Slider など）、`playback.tsx`（`useStepper` と再生コントロール）、`SequenceDiagram.tsx`（プロトコルのシーケンス図） |
| `src/i18n/` | 日英対応。共通文言は `dictionary.ts`、ページ固有の文言は `tr({ ja, en })` でその場に書く |
| `src/content/blog/{ja,en}/<slug>.md` | ブログ記事の正本。**日英を必ず対で置く** |
| `src/lib/blog/` | カテゴリ・タグ定義（`taxonomy.ts`）、ビルド時の検証（`schema.ts`）と Markdown 描画（`markdown.ts`）、ブラウザ側の読み込み（`posts.ts`、`virtual:blog-posts` から） |
| `plugins/blog.ts` | ビルド時の記事検証、sitemap / RSS / robots.txt、記事ごとの静的 HTML（OGP・canonical 付き）の書き出し |

## 規約

- URL: 日本語は `/...`、英語は `/en/...`。リンクは必ず `useI18n().to('/path')` で作る
- 本番は正規ルート以外を 404 にする。`App.tsx` にルートを増やしたら `plugins/blog.ts` の `staticRoutes()` にも足す（トピックは `registry.ts` から自動）
- 画面に出す文言は**日英両方**を用意する。片方だけの文言を足さない
- 可視化は「全ステップを先に計算 → `useStepper` の index で描画」の形にそろえる。アルゴリズム本体は描画から分けて純粋関数にし、テストを書ける形にする
- 色だけで状態を区別しない（凡例やラベルを添える）。ダークモード（`dark:`）でも読めるようにする
- `any` / `@ts-ignore` を使わない
- 可視化ページ（`src/features/<id>/`）に見出し（`PageHeader` / `<h1>`）や `Container` を書かない。パンくず・タイトル・概要・関連記事は `src/pages/TopicPage.tsx` が `registry.ts` から出す
- three.js のラベルは drei の `<Html>` ではなく `<Text>` / `<Billboard>` を使う（`<Html>` は React 19 で root のアンマウント警告を出す）
- ブラウザでの確認は Chrome を使う。パスキーは CDP の仮想認証器（`WebAuthn.addVirtualAuthenticator`）で自動テストできる
