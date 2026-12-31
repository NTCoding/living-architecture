import type { Workflow } from '@mastra/core/workflows'
import { listMastraRuns } from '../../../../infra/external-clients/mastra/mastra-run'
import { FactoryRuns } from '../../queries/factory-runs'

/** @riviere-role query-model-loader */
export class RunsLoader {
  constructor(private readonly workflows: readonly Workflow[]) {}

  async load(): Promise<FactoryRuns> {
    const saved = await Promise.all(this.workflows.map((workflow) => listMastraRuns(workflow)))
    return FactoryRuns.from(saved.flat())
  }
}
