import { createCanonicalIssueFixtures } from '@software-factory/issue-tracking-use-cases'
import { StandInGhJsonFile } from '@software-factory/issue-tracking-use-cases/node'

/**
 * Closes every ticket of an epic, as GitHub does once their pull requests are merged.
 * @riviere-role main
 */
export function closeStandInTickets(issuesFilePath: string, milestone: string): void {
  const file = new StandInGhJsonFile(issuesFilePath, createCanonicalIssueFixtures())
  const records = file.read()
  file.write({
    ...records,
    issues: records.issues.map((issue) =>
      issue.milestone?.title === milestone ? { ...issue, state: 'CLOSED' } : issue,
    ),
  })
}

if (import.meta.url === `file://${process.argv[1]}`) {
  closeStandInTickets(String(process.argv[2]), String(process.argv[3]))
}
