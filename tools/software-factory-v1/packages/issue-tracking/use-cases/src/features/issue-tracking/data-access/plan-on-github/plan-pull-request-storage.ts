import { PlanFiles } from '@software-factory/issue-tracking-domain-model'
import type { GitHubCliFilesClient } from '../../../../infra/external-clients/github-cli/github-cli-files-client'
import { findPlanPullRequest, planBranchPrefixOf } from './plan-branches'
import type { PlanDirectory } from './plan-directory'
import { withIssueTracker } from './plan-tracker-unavailable'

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
 * goes to the same one. The same plan is only stored once at a time, so a second request finds the
 * pull request that was opened by the first one.
 */
export class PlanPullRequestStorage {
  private readonly lastStores = new Map<string, Promise<void>>()

  constructor(
    private readonly github: GitHubCliFilesClient,
    private readonly plans: PlanDirectory,
    private readonly now: () => Date,
  ) {}

  store(epicSlug: string): Promise<void> {
    return this.inTurn(epicSlug, () => withIssueTracker(() => this.putInPullRequest(epicSlug)))
  }

  private inTurn(epicSlug: string, storePlan: () => Promise<void>): Promise<void> {
    const previous = this.lastStores.get(epicSlug) ?? Promise.resolve()
    const stored = previous.then(storePlan)
    const settled = stored.catch(() => undefined)
    this.lastStores.set(epicSlug, settled)
    return stored
  }

  private async putInPullRequest(epicSlug: string): Promise<void> {
    const files = await this.plans.readPlan(epicSlug)
    const current = PlanFiles.fromIds(new Map(files.map((file) => [file.path, file.id])))
    if (!current.hasDocuments()) {
      throw new PlanWithoutDocumentsError(epicSlug)
    }
    const directory = this.plans.repositoryPathOfPlan(epicSlug)
    const pullRequest = await findPlanPullRequest(this.github, epicSlug)
    const { written, removed } = current.changesSince(
      PlanFiles.fromIds(await this.github.listFileIds({ directory, commit: pullRequest?.head })),
    )
    if (written.length + removed.length === 0) {
      return
    }
    const { branch, head } = pullRequest ?? (await this.createBranch(epicSlug))
    const headline = `docs(planning): put the plan of ${epicSlug} on main`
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
        body: bodyFor(epicSlug, directory),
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

function bodyFor(epicSlug: string, directory: string): string {
  return [
    `This is the plan of the epic "${epicSlug}" as it is in the factory.`,
    'The agents that build its tickets read the plan on the main branch.',
    `After the merge, \`git pull\` can refuse because the factory already has these files. Run \`git add ${directory}\` first and pull again.`,
  ].join('\n\n')
}
