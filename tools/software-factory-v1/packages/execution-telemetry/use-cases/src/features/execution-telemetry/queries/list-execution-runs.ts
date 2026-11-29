import {
  projectExecutionTimeline,
  type ExecutionTelemetryPort,
} from '@software-factory/execution-telemetry-domain-model'
import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'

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
  constructor(private readonly telemetry: ExecutionTelemetryPort) {}

  async execute(input: ListExecutionRunsInput): Promise<ExecutionRunsQueryModel> {
    const rawRuns = await this.telemetry.listRunSummaries()
    const filtered =
      input.epicSlug === undefined
        ? rawRuns
        : rawRuns.filter((run) => run.epicSlug === input.epicSlug)
    const runs = filtered.map(
      (run) => projectExecutionTimeline(run, input.anomalyBudgetSeconds).run,
    )
    return { runs }
  }
}
