import { ExecutionRunNotFoundError } from '@software-factory/execution-telemetry-domain-model'
import { RunId, type RunToolCalls } from '@software-factory/execution-telemetry-published-language'
import type { RunToolCallsReader } from './execution-telemetry-snapshot'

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
  constructor(private readonly telemetry: RunToolCallsReader) {}

  async execute(input: GetRunToolCallsInput): Promise<RunToolCallsQueryModel> {
    const id = RunId.parse(input.runId).toString()
    const { toolCalls } = await this.telemetry.loadRunToolCalls(id)
    if (toolCalls === null) {
      throw new ExecutionRunNotFoundError(id)
    }
    return { toolCalls }
  }
}
