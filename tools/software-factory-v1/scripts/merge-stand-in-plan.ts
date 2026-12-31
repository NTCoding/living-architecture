import { createCanonicalIssueFixtures } from '@software-factory/issue-tracking-use-cases'
import { StandInGhJsonFile } from '@software-factory/issue-tracking-use-cases/node'

export class PlanBranchMissingError extends Error {
  constructor(epicSlug: string) {
    super(`The stand-in for GitHub has no pull request with the plan of "${epicSlug}".`)
    this.name = 'PlanBranchMissingError'
  }
}

/**
 * Merges the pull request with the plan of an epic, as the person does on GitHub.
 * @riviere-role main
 */
export function mergeStandInPlan(issuesFilePath: string, epicSlug: string): void {
  const file = new StandInGhJsonFile(issuesFilePath, createCanonicalIssueFixtures())
  const records = file.read()
  const merged = records.branches.find((branch) => branch.name.startsWith(`plan/${epicSlug}/`))
  if (merged === undefined) {
    throw new PlanBranchMissingError(epicSlug)
  }
  file.write({
    ...records,
    pullRequests: records.pullRequests.map((pullRequest) =>
      pullRequest.number === merged.pullRequestNumber
        ? { ...pullRequest, state: 'MERGED' }
        : pullRequest,
    ),
    branches: [{ name: 'main', head: `${merged.head}-merged`, files: merged.files }],
  })
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mergeStandInPlan(String(process.argv[2]), String(process.argv[3]))
}
