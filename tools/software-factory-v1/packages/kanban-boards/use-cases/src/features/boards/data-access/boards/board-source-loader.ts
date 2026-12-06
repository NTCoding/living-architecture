import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { EpicSummary } from '@software-factory/planning-published-language'
import type {
  BoardSourceSnapshot,
  BoardSources,
  ExecutionBoardSourceSnapshot,
  PlanningBoardSourceSnapshot,
  ShippedArchiveSourceSnapshot,
} from '../../queries/board-source-snapshot'

const EPIC_MARKER_FILE_NAME = 'marker.yml'
const EPIC_ISSUE_NUMBERS_FIELD_NAME = 'githubIssueNumbers'

interface TrackerAnswers {
  readonly tickets: readonly TrackedTicket[]
  readonly changeRequests: readonly ChangeRequest[]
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

/** @riviere-role query-model-loader */
export class BoardSourceLoader {
  constructor(private readonly sources: BoardSources) {}

  async loadPlanningEpics(): Promise<PlanningBoardSourceSnapshot> {
    return { epics: await this.sources.listEpicSummaries() }
  }

  async loadBoardData(epicSlugs?: readonly string[]): Promise<BoardSourceSnapshot> {
    const [allEpics, runs] = await Promise.all([
      this.sources.listEpicSummaries(),
      this.sources.listExecutionRuns(),
    ])
    const epics =
      epicSlugs === undefined ? allEpics : allEpics.filter((epic) => epicSlugs.includes(epic.slug))
    const issueNumbers = Array.from(new Set(epics.flatMap((epic) => epic.githubIssueNumbers)))
    const trackerAnswers = await this.loadTrackerAnswers(issueNumbers)
    return {
      epics,
      runs,
      ...trackerAnswers,
    }
  }

  async loadExecutionBoardData(epicSlug?: string): Promise<ExecutionBoardSourceSnapshot> {
    const allRuns = await this.sources.listExecutionRuns()
    const runs =
      epicSlug === undefined ? allRuns : allRuns.filter((run) => run.epicSlug === epicSlug)
    const issueNumbers = Array.from(new Set(runs.map((run) => run.issueNumber)))
    const trackerAnswers = await this.loadTrackerAnswers(issueNumbers)
    return {
      runs,
      ...trackerAnswers,
    }
  }

  async loadShippedArchiveData(): Promise<ShippedArchiveSourceSnapshot> {
    const epics = await this.sources.listEpicSummaries()
    const shippedNumbers = Array.from(
      new Set(
        epics
          .filter((epic) => epic.archiveState === 'shipped')
          .flatMap((epic) => epic.githubIssueNumbers),
      ),
    )
    const trackerAnswers = await this.loadTrackerAnswers(shippedNumbers)
    return {
      epics,
      ...trackerAnswers,
    }
  }

  private async loadTrackerAnswers(issueNumbers: readonly number[]): Promise<TrackerAnswers> {
    if (issueNumbers.length === 0) {
      return { tickets: [], changeRequests: [] }
    }
    const [tickets, changeRequests] = await Promise.all([
      this.resolveTickets(issueNumbers),
      this.sources.listChangeRequestsForTickets(issueNumbers),
    ])
    return { tickets, changeRequests }
  }

  private async resolveTickets(issueNumbers: readonly number[]): Promise<readonly TrackedTicket[]> {
    if (this.sources.resolveTicketsIndividually !== true) {
      return this.sources.listTicketsByNumbers(issueNumbers)
    }
    const resolutions = await Promise.allSettled(
      issueNumbers.map((issueNumber) => this.sources.listTicketsByNumbers([issueNumber])),
    )
    const resolvedTickets = resolutions.flatMap((resolution) =>
      resolution.status === 'fulfilled' ? resolution.value : [],
    )
    const unresolvedNumbers = issueNumbers.filter(
      (_issueNumber, position) => resolutions.at(position)?.status === 'rejected',
    )
    if (unresolvedNumbers.length > 0 && this.sources.reportUnresolvedIssueNumbers !== undefined) {
      const epics = await this.sources.listEpicSummaries()
      this.sources.reportUnresolvedIssueNumbers(
        unresolvedNumbers.flatMap((issueNumber) =>
          claimLinesOf(
            issueNumber,
            epics.filter((epic) => epic.githubIssueNumbers.includes(issueNumber)),
          ),
        ),
      )
    }
    return resolvedTickets
  }
}
