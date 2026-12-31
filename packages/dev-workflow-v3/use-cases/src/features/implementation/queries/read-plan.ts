import { IssueOrPullRequestNumber } from '@living-architecture/dev-workflow-v3-domain-model'
import type { WrittenPlanLoader } from '../data-access/runs/written-plan-loader'
import type { WrittenPlan } from './written-plan'

/** @riviere-role query-model-use-case-input */
export interface ReadPlanInput {
  /** The number of the issue, as typed. */
  readonly issueNumber: string
}

/** @riviere-role query-model-use-case */
export class ReadPlan {
  constructor(private readonly plans: WrittenPlanLoader) {}

  async execute(input: ReadPlanInput): Promise<WrittenPlan> {
    return await this.plans.load(IssueOrPullRequestNumber.parse(input.issueNumber).value())
  }
}
