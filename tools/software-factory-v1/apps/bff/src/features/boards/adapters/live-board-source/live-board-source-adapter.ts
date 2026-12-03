import type { BoardSourcePort } from '@software-factory/kanban-boards-domain-model'
import type {
  ExecutionRunsQueryModel,
  ListExecutionRunsInput,
} from '@software-factory/execution-telemetry-use-cases'
import type { EpicListQueryModel, ListEpicsInput } from '@software-factory/planning-use-cases'
import type { IssueTrackerPort } from '@software-factory/issue-tracking-domain-model'
import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { EpicSummary } from '@software-factory/planning-published-language'
import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'

const EPIC_MARKER_FILE_NAME = 'marker.yml'
const EPIC_ISSUE_NUMBERS_FIELD_NAME = 'githubIssueNumbers'

interface LiveBoardSourceAdapterOptions {
  readonly reportUnresolvedIssueNumbers?: ((lines: readonly string[]) => void) | undefined
}

interface EpicSummaryQuery {
  execute(input: ListEpicsInput): Promise<EpicListQueryModel>
}

interface ExecutionSummaryQuery {
  execute(input: ListExecutionRunsInput): Promise<ExecutionRunsQueryModel>
}

function reportUnresolvedIssueNumbersToStderr(lines: readonly string[]): void {
  lines.forEach((line) => console.error(line))
}

function claimLinesOf(
  issueNumber: number,
  claimingEpics: readonly EpicSummary[],
): readonly string[] {
  if (claimingEpics.length === 0) {
    return [`GitHub issue ${String(issueNumber)} does not exist in this repository.`]
  }
  return claimingEpics.map(
    (epic) =>
      `${EPIC_MARKER_FILE_NAME} ${EPIC_ISSUE_NUMBERS_FIELD_NAME} for epic '${epic.slug}' names GitHub issue ${String(issueNumber)}, which this repository does not have.`,
  )
}

/**
 * @riviere-role domain-port-adapter
 * @riviere-role-justification The board query subdomain needs planning, issue tracking, and telemetry answers through one read-only port, and the BFF is what joins them.
 */
export class LiveBoardSourceAdapter implements BoardSourcePort {
  private readonly reportUnresolvedIssueNumbers: (lines: readonly string[]) => void

  constructor(
    private readonly listEpics: EpicSummaryQuery,
    private readonly executionRuns: ExecutionSummaryQuery,
    private readonly issueTracker: IssueTrackerPort,
    options: LiveBoardSourceAdapterOptions = {},
  ) {
    this.reportUnresolvedIssueNumbers =
      options.reportUnresolvedIssueNumbers ?? reportUnresolvedIssueNumbersToStderr
  }

  async listEpicSummaries(): Promise<readonly EpicSummary[]> {
    const result = await this.listEpics.execute({})
    return result.epics
  }

  async listExecutionRuns(): Promise<readonly ExecutionRunSummary[]> {
    const result = await this.executionRuns.execute({})
    return result.runs
  }

  async listTicketsByNumbers(numbers: readonly number[]): Promise<readonly TrackedTicket[]> {
    const resolutions = await Promise.allSettled(
      numbers.map((issueNumber) => this.issueTracker.listTicketsByNumbers([issueNumber])),
    )
    const resolvedTickets = resolutions.flatMap((resolution) =>
      resolution.status === 'fulfilled' ? resolution.value : [],
    )
    const unresolvedNumbers = numbers.filter(
      (_issueNumber, position) => resolutions.at(position)?.status === 'rejected',
    )
    if (unresolvedNumbers.length > 0) {
      await this.reportMissingIssues(unresolvedNumbers)
    }
    return resolvedTickets
  }

  listChangeRequestsForTickets(numbers: readonly number[]): Promise<readonly ChangeRequest[]> {
    return this.issueTracker.listChangeRequestsForTickets(numbers)
  }

  private async reportMissingIssues(unresolvedNumbers: readonly number[]): Promise<void> {
    const epics = await this.listEpicSummaries()
    this.reportUnresolvedIssueNumbers(
      unresolvedNumbers.flatMap((issueNumber) =>
        claimLinesOf(
          issueNumber,
          epics.filter((epic) => epic.githubIssueNumbers.includes(issueNumber)),
        ),
      ),
    )
  }
}
