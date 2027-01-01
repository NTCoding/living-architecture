import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { ExecutionTelemetryLoader } from '../data-access/execution-telemetry/execution-telemetry-loader'

/** @riviere-role query-model-use-case-input */
export interface ListExecutionRunsInput {
  readonly epicSlug?: string
}

/** @riviere-role query-model */
export interface ExecutionRunsQueryModel {
  readonly runs: readonly ExecutionRunSummary[]
}

/** @riviere-role query-model-use-case */
export class ListExecutionRuns {
  constructor(private readonly loader: ExecutionTelemetryLoader) {}

  async execute(input: ListExecutionRunsInput): Promise<ExecutionRunsQueryModel> {
    const { runs: recordedRuns } = await this.loader.loadRunSummaries()
    return {
      runs:
        input.epicSlug === undefined
          ? recordedRuns
          : recordedRuns.filter((run) => run.epicSlug === input.epicSlug),
    }
  }
}
