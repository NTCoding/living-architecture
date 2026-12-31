import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import { createMemoryStorage } from '../../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../../runtime/local-factory-client'

const RUN: ExecutionRunSummary = {
  runId: 'issue-511',
  issueNumber: 511,
  title: 'Store the file hashes',
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 60,
  hasAnomaly: false,
  settings: { model: 'demo/model', observerModel: 'demo/observer', thinking: 'high' },
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-29T09:00:00.000Z',
}

export function clientWithRun(run: Partial<ExecutionRunSummary>): LocalFactoryClient {
  return new LocalFactoryClient({
    storage: createMemoryStorage(),
    telemetrySeed: {
      runs: [{ ...RUN, ...run }],
      spansByRun: {},
      toolCallsByRun: {},
      transcriptsByRun: {},
    },
  })
}
