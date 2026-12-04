import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { blogPlugin } from './plugins/blog.ts'

// https://vite.dev/config/
// 可視化ページは registry.ts の lazy() で分割されるので、three.js / recharts はそのページを開いたときだけ読まれる
export default defineConfig({
  plugins: [react(), tailwindcss(), blogPlugin()],
})
