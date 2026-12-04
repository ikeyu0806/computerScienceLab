import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { blogPlugin } from './plugins/blog'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), blogPlugin()],
  build: {
    rollupOptions: {
      output: {
        // three.js 系は可視化ページでしか使わないので分ける
        manualChunks(id) {
          if (id.includes('node_modules/three') || id.includes('@react-three')) return 'three'
          if (id.includes('node_modules/recharts') || id.includes('node_modules/d3')) return 'charts'
        },
      },
    },
  },
})
