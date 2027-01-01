import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import { createMemoryStorage } from '../../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../../runtime/local-factory-client'
import { startedRun } from './started-run'

export function clientWithRun(run: Partial<ExecutionRunSummary>): LocalFactoryClient {
  return new LocalFactoryClient({
    storage: createMemoryStorage(),
    telemetrySeed: {
      runs: [startedRun(run)],
      spansByRun: {},
      toolCallsByRun: {},
      transcriptsByRun: {},
    },
  })
}
