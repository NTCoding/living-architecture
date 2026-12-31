import { PlanFiles } from '@software-factory/issue-tracking-domain-model'
import type { GitHubCliFilesClient } from '../../../../infra/external-clients/github-cli/github-cli-files-client'
import { findPlanPullRequest, planBranchPrefixOf } from './plan-branches'
import type { PlanDirectory } from './plan-directory'
import { withIssueTracker } from './plan-tracker-unavailable'

/** @riviere-role data-access-model */
export interface PlanToStore {
  readonly epicSlug: string
  readonly epicCode: string
  readonly epicTitle: string
}

/** @riviere-role data-access-error */
export class PlanWithoutDocumentsError extends Error {
  constructor(epicSlug: string) {
    super(`The epic "${epicSlug}" has no documents to put on GitHub.`)
    this.name = 'PlanWithoutDocumentsError'
  }
}

/**
 * @riviere-role data-access-storage
 * Keeps the plan of an epic in a pull request. While that pull request is open, every later version
 * goes to the same one.
 */
export class PlanPullRequestStorage {
  constructor(
    private readonly github: GitHubCliFilesClient,
    private readonly plans: PlanDirectory,
    private readonly now: () => Date,
  ) {}

  store(plan: PlanToStore): Promise<void> {
    return withIssueTracker(() => this.putInPullRequest(plan))
  }

  private async putInPullRequest(plan: PlanToStore): Promise<void> {
    const files = await this.plans.readPlan(plan.epicSlug)
    const current = PlanFiles.fromIds(new Map(files.map((file) => [file.path, file.id])))
    if (!current.hasDocuments()) {
      throw new PlanWithoutDocumentsError(plan.epicSlug)
    }
    const directory = this.plans.repositoryPathOfPlan(plan.epicSlug)
    const pullRequest = await findPlanPullRequest(this.github, plan.epicSlug)
    const { written, removed } = current.changesSince(
      PlanFiles.fromIds(await this.github.listFileIds({ directory, commit: pullRequest?.head })),
    )
    if (written.length + removed.length === 0) {
      return
    }
    const { branch, head } = pullRequest ?? (await this.createBranch(plan.epicSlug))
    const headline = `docs(planning): put the plan of ${plan.epicCode} on main`
    await this.github.commitFiles({
      branch,
      expectedHead: head,
      headline,
      written: files
        .filter((file) => written.includes(file.path))
        .map((file) => ({ path: `${directory}/${file.path}`, contents: file.contents })),
      removed: removed.map((filePath) => `${directory}/${filePath}`),
    })
    if (pullRequest === undefined) {
      await this.github.createPullRequest({
        branch,
        title: headline,
        body: bodyFor(plan, directory),
      })
    }
  }

  private async createBranch(
    epicSlug: string,
  ): Promise<{ readonly branch: string; readonly head: string }> {
    const createdAt = this.now()
      .toISOString()
      .replaceAll(/[^0-9T]/gu, '')
    const branch = `${planBranchPrefixOf(epicSlug)}${createdAt}`
    return { branch, head: await this.github.createBranch(branch) }
  }
}

function bodyFor(plan: PlanToStore, directory: string): string {
  return [
    `The plan of "${plan.epicTitle}", as it is in the factory.`,
    'The agents that build its tickets read the plan on the main branch.',
    `After the merge, \`git pull\` can refuse because the factory already has these files. Run \`git add ${directory}\` first and pull again.`,
  ].join('\n\n')
}
