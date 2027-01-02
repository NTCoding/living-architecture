import { PlanFiles } from '@software-factory/issue-tracking-domain-model'
import type { PlanOnGitHub } from '@software-factory/issue-tracking-published-language'
import type { PlanOnGitHubLoader } from '../data-access/plan-on-github/plan-on-github-loader'

/** @riviere-role query-model-use-case-input */
export interface GetPlanOnGitHubInput {
  readonly epicSlug: string
}

/** @riviere-role query-model */
export interface PlanOnGitHubQueryModel {
  readonly planOnGitHub: PlanOnGitHub
}

/** @riviere-role query-model-use-case */
export class GetPlanOnGitHub {
  constructor(private readonly plans: PlanOnGitHubLoader) {}

  async execute(input: GetPlanOnGitHubInput): Promise<PlanOnGitHubQueryModel> {
    const { inFactory, onMain, openPullRequest } = await this.plans.load(input.epicSlug)
    const plan = PlanFiles.fromIds(inFactory)
    if (openPullRequest !== undefined) {
      const { number, url, files } = openPullRequest
      return {
        planOnGitHub: {
          status: 'in-pull-request',
          pullRequest: { number, url },
          hasNewerChanges: !plan.hasSameDocumentsAs(PlanFiles.fromIds(files)),
        },
      }
    }
    const planOnMain = PlanFiles.fromIds(onMain)
    if (!planOnMain.hasDocuments()) {
      return { planOnGitHub: { status: 'missing' } }
    }
    return {
      planOnGitHub: { status: plan.hasSameDocumentsAs(planOnMain) ? 'on-main' : 'outdated' },
    }
  }
}
