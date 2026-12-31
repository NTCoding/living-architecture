import { ExecutionRunNotFoundError } from '@software-factory/execution-telemetry-domain-model'
import {
  RunId,
  type RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'
import type { RecordedRunLoader } from '../data-access/execution-telemetry/recorded-run-loader'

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
  constructor(private readonly loader: RecordedRunLoader) {}

  async execute(input: GetRunTranscriptsInput): Promise<RunTranscriptsQueryModel> {
    const id = RunId.parse(input.runId).toString()
    const { transcripts } = await this.loader.loadRunTranscripts(id, input.agentId)
    if (transcripts === null) {
      throw new ExecutionRunNotFoundError(id)
    }
    return { transcripts }
  }
}
