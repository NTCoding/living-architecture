import type { ExecutionRunSummariesSnapshot } from '../../queries/execution-run-summaries-snapshot'
import type { OptionalRunSpansAndTokens } from '../../queries/run-spans-and-tokens-snapshot'
import type { OptionalRunToolCalls } from '../../queries/run-tool-calls-snapshot'
import type { OptionalRunTranscripts } from '../../queries/run-transcripts-snapshot'
import type { TelemetryStorageClient } from './telemetry-storage-client'

/** @riviere-role query-model-loader */
export class RecordedRunLoader {
  constructor(private readonly storage: TelemetryStorageClient) {}

  async loadRunSummaries(): Promise<ExecutionRunSummariesSnapshot> {
    return { runs: await this.storage.listRunSummaries() }
  }

  async loadRunSpansAndTokens(runId: string): Promise<OptionalRunSpansAndTokens> {
    return { spansAndTokens: await this.storage.getRunSpansAndTokens(runId) }
  }

  async loadRunToolCalls(runId: string): Promise<OptionalRunToolCalls> {
    return { toolCalls: await this.storage.getRunToolCalls(runId) }
  }

  async loadRunTranscripts(runId: string, agentId?: string): Promise<OptionalRunTranscripts> {
    const transcripts = await this.storage.getRunTranscripts(runId)
    if (transcripts === null || agentId === undefined) {
      return { transcripts }
    }
    return {
      transcripts: {
        runId,
        messages: transcripts.messages.filter((message) => message.agentId === agentId),
      },
    }
  }
}
