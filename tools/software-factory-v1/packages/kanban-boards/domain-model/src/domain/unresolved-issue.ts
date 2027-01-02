import type { EpicSummary } from '@software-factory/planning-published-language'

const EPIC_MARKER_FILE_NAME = 'marker.yml'
const EPIC_ISSUE_NUMBERS_FIELD_NAME = 'githubIssueNumbers'

/** @riviere-role value-object */
export class UnresolvedIssue {
  declare private readonly brand: 'UnresolvedIssue'

  private constructor(
    private readonly issueNumber: number,
    private readonly claimingEpicSlugs: readonly string[],
  ) {}

  static fromIssueNumber(issueNumber: number, epics: readonly EpicSummary[]): UnresolvedIssue {
    return new UnresolvedIssue(
      issueNumber,
      epics
        .filter((epic) => epic.githubIssueNumbers.includes(issueNumber))
        .map((epic) => epic.slug),
    )
  }

  reportLines(): readonly string[] {
    if (this.claimingEpicSlugs.length === 0) {
      return [`GitHub issue ${String(this.issueNumber)} does not exist in this repository.`]
    }
    return this.claimingEpicSlugs.map(
      (epicSlug) =>
        `${EPIC_MARKER_FILE_NAME} ${EPIC_ISSUE_NUMBERS_FIELD_NAME} for epic '${epicSlug}' names GitHub issue ${String(this.issueNumber)}, which this repository does not have.`,
    )
  }
}
