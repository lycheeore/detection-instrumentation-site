import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base 用相对路径：以后推到 GitHub Pages 任意仓库名都不用改配置
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1200,
  },
  server: { port: 5173, host: '127.0.0.1' },
  preview: { port: 4173, host: '127.0.0.1' },
})
