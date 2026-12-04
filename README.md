# Computer Science Lab

アルゴリズム・機械学習・インターネット・認証の仕組みを、動くビジュアルで学ぶコンピュータサイエンス学習サイト（日本語 / English）。

**公開URL: https://computer-science-lab.trace-effect.workers.dev**（[English](https://computer-science-lab.trace-effect.workers.dev/en/)）

- 可視化ページ: `/learn`（英語は `/en/learn`）
- ブログ: `/blog`（英語は `/en/blog`）

## 開発

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # 型チェック + ビルド + ブログ記事の検証
npm run test      # vitest
npm run lint      # oxlint
```

## デプロイ（Cloudflare）

Cloudflare Workers の静的アセット配信を使う（`wrangler.jsonc`、無料プランの範囲で動く）。

```bash
npx wrangler login         # 初回のみ
npm run deploy             # https://computer-science-lab.trace-effect.workers.dev に公開
```

- `VITE_SITE_URL` は sitemap / RSS / canonical の絶対 URL に使う。未指定なら上の workers.dev の URL。独自ドメインにしたら `VITE_SITE_URL=https://<ドメイン> npm run deploy`
- 正規のルート（トピック・ブログ一覧・カテゴリ・タグ・記事、日英）はビルド時に `dist/<path>.html` として書き出す。記事はタイトル・description・OGP・canonical 付き
- それ以外のパスは `404.html` をステータス 404 で返す（`not_found_handling: "404-page"`）

## 記事を書く

`src/content/blog/ja/<slug>.md` と `src/content/blog/en/<slug>.md` を対で置く。書式は `.claude/skills/blog-write/SKILL.md`。

## 開発の進め方（Claude Code）

`CLAUDE.md` と `.claude/skills/lead-and-delegate/SKILL.md` を参照。上位モデルが設計・レビュー、Sonnet が実装、作業単位ごとに commit する。
