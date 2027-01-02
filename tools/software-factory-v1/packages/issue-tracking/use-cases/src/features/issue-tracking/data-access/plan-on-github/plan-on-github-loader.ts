import type { GitHubCliFilesClient } from '../../../../infra/external-clients/github-cli/github-cli-files-client'
import type { PlanFilesSnapshot } from '../../queries/plan-files-snapshot'
import { findPlanPullRequest } from './plan-branches'
import type { PlanDirectory } from './plan-directory'
import { listPlanFileIds } from './plan-files-on-github'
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
    const { directories, files } = await this.plans.readPlan(epicSlug)
    const [onMain, pullRequest] = await Promise.all([
      listPlanFileIds(this.github, directories),
      findPlanPullRequest(this.github, epicSlug),
    ])
    const inFactory = new Map(files.map((file) => [file.path, file.id]))
    if (pullRequest === undefined) {
      return { inFactory, onMain }
    }
    const { number, url, head } = pullRequest
    const filesInPullRequest = await listPlanFileIds(this.github, directories, head)
    return { inFactory, onMain, openPullRequest: { number, url, files: filesInPullRequest } }
  }
}
