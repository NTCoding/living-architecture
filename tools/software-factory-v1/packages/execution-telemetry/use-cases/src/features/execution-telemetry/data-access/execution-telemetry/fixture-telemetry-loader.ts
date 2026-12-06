import type {
  ExecutionRunSummariesSnapshot,
  OptionalRunSpansAndTokens,
  OptionalRunToolCalls,
  OptionalRunTranscripts,
} from '../../queries/execution-telemetry-snapshot'
import {
  createCanonicalTelemetryFixtures,
  type TelemetryFixtureSeed,
} from './canonical-telemetry-fixtures'

/** @riviere-role query-model-loader */
export class FixtureTelemetryLoader {
  constructor(private readonly seed: TelemetryFixtureSeed = createCanonicalTelemetryFixtures()) {}

  async loadRunSummaries(): Promise<ExecutionRunSummariesSnapshot> {
    return { runs: this.seed.runs }
  }

  async loadRunSpansAndTokens(runId: string): Promise<OptionalRunSpansAndTokens> {
    const runExists = this.seed.runs.some((run) => run.runId === runId)
    if (!runExists) {
      return { spansAndTokens: null }
    }
    return {
      spansAndTokens: this.seed.spansByRun[runId] ?? {
        runId,
        totalTokens: 0,
        spans: [],
      },
    }
  }

  async loadRunToolCalls(runId: string): Promise<OptionalRunToolCalls> {
    const runExists = this.seed.runs.some((run) => run.runId === runId)
    if (!runExists) {
      return { toolCalls: null }
    }
    return {
      toolCalls: this.seed.toolCallsByRun[runId] ?? {
        runId,
        totalCalls: 0,
        calls: [],
      },
    }
  }

  async loadRunTranscripts(runId: string, agentId?: string): Promise<OptionalRunTranscripts> {
    const runExists = this.seed.runs.some((run) => run.runId === runId)
    if (!runExists) {
      return { transcripts: null }
    }
    const base = this.seed.transcriptsByRun[runId] ?? { runId, messages: [] }
    if (agentId === undefined) {
      return { transcripts: base }
    }
    return {
      transcripts: {
        runId,
        messages: base.messages.filter((message) => message.agentId === agentId),
      },
    }
  }
}
