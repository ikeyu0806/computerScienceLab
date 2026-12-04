import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { blogPlugin } from './plugins/blog.ts'

// https://vite.dev/config/
// 可視化ページは registry.ts の lazy() で分割されるので、three.js / recharts はそのページを開いたときだけ読まれる
export default defineConfig({
  // テスト（vitest）では記事の検証・書き出しは不要なのでブログプラグインを外す
  plugins: [react(), tailwindcss(), ...(process.env.VITEST ? [] : [blogPlugin()])],
})
