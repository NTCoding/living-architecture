import { ExecutionRunNotFoundError } from '@software-factory/execution-telemetry-domain-model'
import {
  RunId,
  type RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'
import type { RunTranscriptsReader } from './execution-telemetry-snapshot'

/** @riviere-role query-model-use-case-input */
export interface GetRunTranscriptsInput {
  readonly runId: string
  readonly agentId?: string
}

/** @riviere-role query-model */
export interface RunTranscriptsQueryModel {
  readonly transcripts: RunTranscripts
}

/** @riviere-role query-model-use-case */
export class GetRunTranscripts {
  constructor(private readonly telemetry: RunTranscriptsReader) {}

  async execute(input: GetRunTranscriptsInput): Promise<RunTranscriptsQueryModel> {
    const id = RunId.parse(input.runId).toString()
    const { transcripts } = await this.telemetry.loadRunTranscripts(id, input.agentId)
    if (transcripts === null) {
      throw new ExecutionRunNotFoundError(id)
    }
    return { transcripts }
  }
}
