import type {
  ExecutionRunSummary,
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'
import {
  createCanonicalTelemetryFixtures,
  type TelemetryFixtureSeed,
} from './canonical-telemetry-fixtures'
import type { TelemetryStorageClient } from './telemetry-storage-client'

/** @riviere-role data-access-storage */
export class InMemoryTelemetryStorageClient implements TelemetryStorageClient {
  constructor(private readonly seed: TelemetryFixtureSeed = createCanonicalTelemetryFixtures()) {}

  async listRunSummaries(): Promise<readonly ExecutionRunSummary[]> {
    return this.seed.runs
  }

  async getRunSpansAndTokens(runId: string): Promise<RunSpansAndTokens | null> {
    if (!this.hasRun(runId)) {
      return null
    }
    return this.seed.spansByRun[runId] ?? { runId, totalTokens: 0, spans: [] }
  }

  async getRunToolCalls(runId: string): Promise<RunToolCalls | null> {
    if (!this.hasRun(runId)) {
      return null
    }
    return this.seed.toolCallsByRun[runId] ?? { runId, totalCalls: 0, calls: [] }
  }

  async getRunTranscripts(runId: string): Promise<RunTranscripts | null> {
    if (!this.hasRun(runId)) {
      return null
    }
    return this.seed.transcriptsByRun[runId] ?? { runId, messages: [] }
  }

  private hasRun(runId: string): boolean {
    return this.seed.runs.some((run) => run.runId === runId)
  }
}
