import type { ExecutionTelemetryPort } from '@software-factory/execution-telemetry-domain-model'
import type {
  ExecutionRunSummary,
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'
import {
  createCanonicalTelemetryFixtures,
  type TelemetryFixtureSeed,
} from '../../../../infra/external-clients/telemetry-fixtures/canonical-telemetry-fixtures'

/** @riviere-role domain-port-adapter */
export class FixtureTelemetryAdapter implements ExecutionTelemetryPort {
  constructor(private readonly seed: TelemetryFixtureSeed = createCanonicalTelemetryFixtures()) {}

  async listRunSummaries(): Promise<readonly ExecutionRunSummary[]> {
    return this.seed.runs
  }

  async getRunSpansAndTokens(runId: string): Promise<RunSpansAndTokens | null> {
    const runExists = this.seed.runs.some((run) => run.runId === runId)
    if (!runExists) {
      return null
    }
    return (
      this.seed.spansByRun[runId] ?? {
        runId,
        totalTokens: 0,
        spans: [],
      }
    )
  }

  async getRunToolCalls(runId: string): Promise<RunToolCalls | null> {
    const runExists = this.seed.runs.some((run) => run.runId === runId)
    if (!runExists) {
      return null
    }
    return (
      this.seed.toolCallsByRun[runId] ?? {
        runId,
        totalCalls: 0,
        calls: [],
      }
    )
  }

  async getRunTranscripts(runId: string, agentId?: string): Promise<RunTranscripts | null> {
    const runExists = this.seed.runs.some((run) => run.runId === runId)
    if (!runExists) {
      return null
    }
    const base = this.seed.transcriptsByRun[runId] ?? { runId, messages: [] }
    if (agentId === undefined) {
      return base
    }
    return {
      runId,
      messages: base.messages.filter((message) => message.agentId === agentId),
    }
  }
}
