import path from 'node:path'
import { defineConfig } from 'vitest/config'

const repoRoot = path.resolve(__dirname, '../../..')

export default defineConfig(() => ({
  root: __dirname,
  test: {
    name: 'software-factory-scripts',
    watch: false,
    globals: true,
    environment: 'node',
    include: ['*.spec.ts'],
    reporters: ['default'],
  },
  resolve: {
    conditions: ['@living-architecture/source'],
    // The scripts are run with tsx against tools/software-factory-v1/tsconfig.json rather than
    // through a package, so they have no node_modules of their own to resolve the packages from.
    alias: {
      '@software-factory/planning-published-language': path.resolve(
        repoRoot,
        'tools/software-factory-v1/packages/planning/published-language/src/index.ts',
      ),
      '@software-factory/planning-domain-model': path.resolve(
        repoRoot,
        'tools/software-factory-v1/packages/planning/domain-model/src/index.ts',
      ),
      '@software-factory/planning-use-cases/node': path.resolve(
        repoRoot,
        'tools/software-factory-v1/packages/planning/use-cases/src/node.ts',
      ),
      '@software-factory/planning-use-cases': path.resolve(
        repoRoot,
        'tools/software-factory-v1/packages/planning/use-cases/src/index.ts',
      ),
      '@software-factory/issue-tracking-published-language': path.resolve(
        repoRoot,
        'tools/software-factory-v1/packages/issue-tracking/published-language/src/index.ts',
      ),
      '@software-factory/issue-tracking-domain-model': path.resolve(
        repoRoot,
        'tools/software-factory-v1/packages/issue-tracking/domain-model/src/index.ts',
      ),
      '@software-factory/issue-tracking-use-cases/node': path.resolve(
        repoRoot,
        'tools/software-factory-v1/packages/issue-tracking/use-cases/src/node.ts',
      ),
      '@software-factory/issue-tracking-use-cases': path.resolve(
        repoRoot,
        'tools/software-factory-v1/packages/issue-tracking/use-cases/src/index.ts',
      ),
      '@software-factory/execution-telemetry-published-language': path.resolve(
        repoRoot,
        'tools/software-factory-v1/packages/execution-telemetry/published-language/src/index.ts',
      ),
      '@software-factory/execution-telemetry-domain-model': path.resolve(
        repoRoot,
        'tools/software-factory-v1/packages/execution-telemetry/domain-model/src/index.ts',
      ),
      '@software-factory/execution-telemetry-use-cases/node': path.resolve(
        repoRoot,
        'tools/software-factory-v1/packages/execution-telemetry/use-cases/src/node.ts',
      ),
      '@software-factory/execution-telemetry-use-cases': path.resolve(
        repoRoot,
        'tools/software-factory-v1/packages/execution-telemetry/use-cases/src/index.ts',
      ),
    },
  },
  cacheDir: path.join(repoRoot, 'node_modules/.vite/software-factory-scripts'),
}))
