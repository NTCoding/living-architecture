import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    conditions: ['@living-architecture/source'],
  },
  server: {
    port: 5179,
    strictPort: false,
  },
})
