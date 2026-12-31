import path from 'node:path'
import { defineConfig } from 'vitest/config'

const repoRoot = path.resolve(__dirname, '../../..')

export default defineConfig(() => ({
  root: __dirname,
  test: {
    name: 'software-factory-e2e',
    watch: false,
    globals: true,
    environment: 'node',
    include: ['*.e2e.spec.ts'],
    globalSetup: ['./support/build-web-app.ts'],
    testTimeout: 120000,
    hookTimeout: 180000,
    reporters: ['default'],
  },
  resolve: {
    conditions: ['@living-architecture/source'],
  },
  cacheDir: path.join(repoRoot, 'node_modules/.vite/software-factory-e2e'),
}))
