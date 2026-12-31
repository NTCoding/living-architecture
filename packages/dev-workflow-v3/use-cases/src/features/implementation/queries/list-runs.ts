import type { RunsLoader } from '../data-access/runs/runs-loader'
import type { FactoryRuns } from './factory-runs'

/** @riviere-role query-model-use-case-input */
export interface ListRunsInput {
  /** Whether to leave out the runs that don't wait for a person. */
  readonly onlyWaiting: boolean
}

/** @riviere-role query-model-use-case */
export class ListRuns {
  constructor(private readonly runs: RunsLoader) {}

  async execute(input: ListRunsInput): Promise<FactoryRuns> {
    const all = await this.runs.load()
    return input.onlyWaiting ? all.waiting() : all
  }
}
