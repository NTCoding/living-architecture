import { ExecutionTimeline } from '@software-factory/execution-telemetry-domain-model'
import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type { RunSummaryReader } from './execution-telemetry-snapshot'

/** @riviere-role query-model-use-case-input */
export interface ListExecutionRunsInput {
  readonly epicSlug?: string
  readonly anomalyBudgetSeconds?: number
}

/** @riviere-role query-model */
export interface ExecutionRunsQueryModel {
  readonly runs: readonly ExecutionRunSummary[]
}

/** @riviere-role query-model-use-case */
export class ListExecutionRuns {
  constructor(private readonly telemetry: RunSummaryReader) {}

  async execute(input: ListExecutionRunsInput): Promise<ExecutionRunsQueryModel> {
    const { runs: rawRuns } = await this.telemetry.loadRunSummaries()
    const filtered =
      input.epicSlug === undefined
        ? rawRuns
        : rawRuns.filter((run) => run.epicSlug === input.epicSlug)
    const runs = filtered.map((run) =>
      ExecutionTimeline.fromRun(run, input.anomalyBudgetSeconds).run(),
    )
    return { runs }
  }
}
