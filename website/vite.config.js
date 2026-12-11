import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// https://vitejs.dev/config/
export default defineConfig({
    plugins: [react()],
    base: '/',
    server: {
        port: 5173,
        proxy: {
            // 本地联调:website 与 docs 双站并存,dev 下 /docs 转发到 VitePress
            '/docs': 'http://localhost:5174',
        },
    },
});
