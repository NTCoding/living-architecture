import type { GitHubCliFilesClient } from '../../../../infra/external-clients/github-cli/github-cli-files-client'
import type { PlanFilesSnapshot } from '../../queries/plan-files-snapshot'
import { findPlanPullRequest } from './plan-branches'
import type { PlanDirectory } from './plan-directory'
import { withIssueTracker } from './plan-tracker-unavailable'

/** @riviere-role query-model-loader */
export class PlanOnGitHubLoader {
  constructor(
    private readonly github: GitHubCliFilesClient,
    private readonly plans: PlanDirectory,
  ) {}

  load(epicSlug: string): Promise<PlanFilesSnapshot> {
    return withIssueTracker(() => this.loadFiles(epicSlug))
  }

  private async loadFiles(epicSlug: string): Promise<PlanFilesSnapshot> {
    const directory = this.plans.repositoryPathOfPlan(epicSlug)
    const [plan, onMain, pullRequest] = await Promise.all([
      this.plans.readPlan(epicSlug),
      this.github.listFileIds({ directory }),
      findPlanPullRequest(this.github, epicSlug),
    ])
    const inFactory = new Map(plan.map((file) => [file.path, file.id]))
    if (pullRequest === undefined) {
      return { inFactory, onMain }
    }
    const { number, url, head } = pullRequest
    const files = await this.github.listFileIds({ directory, commit: head })
    return { inFactory, onMain, openPullRequest: { number, url, files } }
  }
}
