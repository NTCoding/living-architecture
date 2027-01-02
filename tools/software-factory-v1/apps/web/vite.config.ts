import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const factoryBffOrigin = process.env['FACTORY_BFF_ORIGIN'] ?? 'http://127.0.0.1:4848'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    conditions: ['@living-architecture/source'],
  },
  server: {
    port: 5179,
    strictPort: false,
    proxy: {
      '/api': {
        target: factoryBffOrigin,
        changeOrigin: true,
      },
    },
  },
})
