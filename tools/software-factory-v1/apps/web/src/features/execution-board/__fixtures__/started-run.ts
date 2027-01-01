import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'

export function startedRun(overrides: Partial<ExecutionRunSummary> = {}): ExecutionRunSummary {
  return {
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
    ...overrides,
  }
}
