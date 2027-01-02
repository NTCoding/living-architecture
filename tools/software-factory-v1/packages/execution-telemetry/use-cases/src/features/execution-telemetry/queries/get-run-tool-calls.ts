import { ExecutionRunNotFoundError } from '@software-factory/execution-telemetry-domain-model'
import { RunId, type RunToolCalls } from '@software-factory/execution-telemetry-published-language'
import type { RecordedRunLoader } from '../data-access/execution-telemetry/recorded-run-loader'

/** @riviere-role query-model-use-case-input */
export interface GetRunToolCallsInput {
  readonly runId: string
}

/** @riviere-role query-model */
export interface RunToolCallsQueryModel {
  readonly toolCalls: RunToolCalls
}

/** @riviere-role query-model-use-case */
export class GetRunToolCalls {
  constructor(private readonly loader: RecordedRunLoader) {}

  async execute(input: GetRunToolCallsInput): Promise<RunToolCallsQueryModel> {
    const id = RunId.parse(input.runId).toString()
    const { toolCalls } = await this.loader.loadRunToolCalls(id)
    if (toolCalls === null) {
      throw new ExecutionRunNotFoundError(id)
    }
    return { toolCalls }
  }
}
