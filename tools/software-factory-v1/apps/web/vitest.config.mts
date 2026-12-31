import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const repoRoot = path.resolve(__dirname, '../../../..')

export default defineConfig(() => ({
  root: __dirname,
  cacheDir: '../../../../node_modules/.vite/tools/software-factory-v1/apps/web',
  plugins: [react()],
  resolve: {
    conditions: ['@living-architecture/source'],
  },
  test: {
    name: '@software-factory/web',
    watch: false,
    globals: true,
    testTimeout: 30_000,
    environment: 'jsdom',
    setupFiles: ['./src/shell/test-setup.ts'],
    include: ['src/**/*.spec.{ts,tsx}'],
    reporters: ['default'],
    coverage: {
      enabled: true,
      reportsDirectory: './test-output/vitest/coverage',
      provider: 'v8' as const,
      reporter: ['text', ['lcov', { projectRoot: repoRoot }]] as [
        'text',
        ['lcov', { projectRoot: string }],
      ],
      exclude: ['src/shell/main.tsx', 'src/shell/test-setup.ts'],
      thresholds: {
        lines: 85,
        statements: 85,
        functions: 80,
        branches: 75,
      },
    },
  },
}))
