import { StandInGhJsonFile } from '@software-factory/issue-tracking-use-cases/node'

const NO_RECORDS = {
  issues: [],
  pullRequests: [],
  milestones: [],
  closedMilestones: [],
  branches: [],
  labels: [],
}

/**
 * Adds a pull request for the issue to the issues file of the sandbox.
 * @riviere-role main
 */
export function openStandInPullRequest(
  issuesFilePath: string,
  issueNumber: number,
): { readonly pullRequestNumber: number; readonly pullRequestUrl: string } {
  const store = new StandInGhJsonFile(issuesFilePath, NO_RECORDS)
  const records = store.read()
  const issue = records.issues.find((candidate) => candidate.number === issueNumber)
  const pullRequestNumber =
    Math.max(
      ...records.issues.map((candidate) => candidate.number),
      ...records.pullRequests.map((candidate) => candidate.number),
    ) + 1
  const url = `https://github.com/living-architecture/living-architecture/pull/${String(pullRequestNumber)}`
  store.write({
    ...records,
    pullRequests: [
      ...records.pullRequests,
      {
        number: pullRequestNumber,
        title: issue?.title ?? `Implement issue ${String(issueNumber)}`,
        state: 'OPEN',
        isDraft: false,
        url,
        reviewDecision: 'REVIEW_REQUIRED',
        closingIssuesReferences: [{ number: issueNumber }],
        updatedAt: new Date().toISOString(),
      },
    ],
  })
  return { pullRequestNumber, pullRequestUrl: url }
}
