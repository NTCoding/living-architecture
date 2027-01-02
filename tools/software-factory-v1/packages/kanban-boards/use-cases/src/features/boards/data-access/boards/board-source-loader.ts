import {
  IssueTrackerUnavailableError,
  type ChangeRequest,
  type TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import { UnresolvedIssue } from '@software-factory/kanban-boards-domain-model'
import type { AllEpicsBoardSourceSnapshot } from '../../queries/all-epics-board-source-snapshot'
import type { BoardSources } from '../../queries/board-sources'
import type { ExecutionBoardSourceSnapshot } from '../../queries/execution-board-source-snapshot'
import type { PlanningBoardSourceSnapshot } from '../../queries/planning-board-source-snapshot'
import type { ShippedArchiveSourceSnapshot } from '../../queries/shipped-archive-source-snapshot'

interface TicketsAnswer {
  readonly tickets: readonly TrackedTicket[]
  readonly unresolvedNumbers: readonly number[]
}

interface ChangeRequestsAnswer {
  readonly changeRequests: readonly ChangeRequest[]
  readonly issueTrackerUnavailableReason?: string | undefined
}

interface TrackerAnswers extends ChangeRequestsAnswer {
  readonly tickets: readonly TrackedTicket[]
}

/** @riviere-role query-model-loader */
export class BoardSourceLoader {
  constructor(private readonly sources: BoardSources) {}

  async loadPlanningBoard(): Promise<PlanningBoardSourceSnapshot> {
    return { epics: await this.sources.listEpicSummaries() }
  }

  async loadAllEpicsBoard(epicSlugs?: readonly string[]): Promise<AllEpicsBoardSourceSnapshot> {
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

  async loadExecutionBoard(epicSlug?: string): Promise<ExecutionBoardSourceSnapshot> {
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

  async loadShippedArchive(): Promise<ShippedArchiveSourceSnapshot> {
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
    const [{ tickets, unresolvedNumbers }, changeRequestsAnswer] = await Promise.all([
      this.resolveTickets(issueNumbers),
      this.loadChangeRequests(issueNumbers),
    ])
    if (changeRequestsAnswer.issueTrackerUnavailableReason === undefined) {
      await this.reportMissingIssues(unresolvedNumbers)
    }
    return { tickets, ...changeRequestsAnswer }
  }

  private async loadChangeRequests(issueNumbers: readonly number[]): Promise<ChangeRequestsAnswer> {
    try {
      return { changeRequests: await this.sources.listChangeRequestsForTickets(issueNumbers) }
    } catch (error) {
      if (error instanceof IssueTrackerUnavailableError) {
        return { changeRequests: [], issueTrackerUnavailableReason: error.message }
      }
      throw error
    }
  }

  private async resolveTickets(issueNumbers: readonly number[]): Promise<TicketsAnswer> {
    if (this.sources.resolveTicketsIndividually !== true) {
      return {
        tickets: await this.sources.listTicketsByNumbers(issueNumbers),
        unresolvedNumbers: [],
      }
    }
    const resolutions = await Promise.allSettled(
      issueNumbers.map((issueNumber) => this.sources.listTicketsByNumbers([issueNumber])),
    )
    return {
      tickets: resolutions.flatMap((resolution) =>
        resolution.status === 'fulfilled' ? resolution.value : [],
      ),
      unresolvedNumbers: issueNumbers.filter(
        (_issueNumber, position) => resolutions.at(position)?.status === 'rejected',
      ),
    }
  }

  private async reportMissingIssues(unresolvedNumbers: readonly number[]): Promise<void> {
    if (unresolvedNumbers.length > 0 && this.sources.reportUnresolvedIssueNumbers !== undefined) {
      const epics = await this.sources.listEpicSummaries()
      this.sources.reportUnresolvedIssueNumbers(
        unresolvedNumbers.flatMap((issueNumber) =>
          UnresolvedIssue.fromIssueNumber(issueNumber, epics).reportLines(),
        ),
      )
    }
  }
}
