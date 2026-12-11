import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 联调约定:docs dev 在 5174;如本地端口冲突,可用环境变量覆盖
//   DOCS_DEV_PORT=5174 WEBSITE_DEV_PORT=5173 npm run dev
const DOCS_DEV_PORT = process.env.DOCS_DEV_PORT || '5174'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  base: '/',
  server: {
    port: Number(process.env.WEBSITE_DEV_PORT) || 5173,
    proxy: {
      // 本地联调:website 与 docs 双站并存,dev 下 /docs 转发到 VitePress
      '/docs': `http://localhost:${DOCS_DEV_PORT}`,
    },
  },
})
