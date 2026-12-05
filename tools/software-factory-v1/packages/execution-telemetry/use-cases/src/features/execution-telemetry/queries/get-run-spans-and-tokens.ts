import { ExecutionRunNotFoundError } from '@software-factory/execution-telemetry-domain-model'
import {
  RunId,
  type RunSpansAndTokens,
} from '@software-factory/execution-telemetry-published-language'
import type { RunSpansReader } from './execution-telemetry-snapshot'

/** @riviere-role query-model-use-case-input */
export interface GetRunSpansAndTokensInput {
  readonly runId: string
}

/** @riviere-role query-model */
export interface RunSpansAndTokensQueryModel {
  readonly spansAndTokens: RunSpansAndTokens
}

/** @riviere-role query-model-use-case */
export class GetRunSpansAndTokens {
  constructor(private readonly telemetry: RunSpansReader) {}

  async execute(input: GetRunSpansAndTokensInput): Promise<RunSpansAndTokensQueryModel> {
    const id = RunId.parse(input.runId).toString()
    const { spansAndTokens } = await this.telemetry.loadRunSpansAndTokens(id)
    if (spansAndTokens === null) {
      throw new ExecutionRunNotFoundError(id)
    }
    return { spansAndTokens }
  }
}
