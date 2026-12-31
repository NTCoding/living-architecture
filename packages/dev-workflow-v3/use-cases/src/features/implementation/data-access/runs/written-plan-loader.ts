import type { Workflow } from '@mastra/core/workflows'
import { listMastraRuns } from '../../../../infra/external-clients/mastra/mastra-run'
import { WrittenPlan } from '../../queries/written-plan'

/** @riviere-role query-model-loader */
export class WrittenPlanLoader {
  constructor(private readonly startImplementation: Workflow) {}

  async load(issueNumber: number): Promise<WrittenPlan> {
    return WrittenPlan.from(issueNumber, await listMastraRuns(this.startImplementation))
  }
}
