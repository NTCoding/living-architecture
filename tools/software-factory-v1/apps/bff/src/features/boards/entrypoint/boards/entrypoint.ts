import {
  ExecutionTelemetryLoader,
  ListExecutionRuns,
  type RecordedRunLoader,
} from '@software-factory/execution-telemetry-use-cases'
import type { GitHubCliIssueTrackerLoader } from '@software-factory/issue-tracking-use-cases'
import {
  BoardSourceLoader,
  GetAllEpicsBoard,
  GetExecutionBoard,
  GetPlanningBoard,
  GetShippedArchive,
  TicketsToBuildLoader,
} from '@software-factory/kanban-boards-use-cases'
import type { PlanningBoardGrouping } from '@software-factory/kanban-boards-published-language'
import type { GetEpicDeliveryPlan, ListEpics } from '@software-factory/planning-use-cases'
import type { Context } from 'hono'
import { okResponse } from '../../../../infra/http/http-responses'
import { boardsFailureResponse } from './boards-failure-response'

/** @riviere-role command-use-case-input */
export interface BoardsEntrypointInput {
  readonly listEpics: ListEpics
  readonly telemetry: RecordedRunLoader
  readonly issueTracker: GitHubCliIssueTrackerLoader
  readonly reportUnresolvedIssueNumbers?: ((lines: readonly string[]) => void) | undefined
}

/** @riviere-role command-use-case-input */
export interface ExecutionBoardEntrypointInput {
  readonly boards: BoardsEntrypointInput
  readonly getEpicDeliveryPlan: GetEpicDeliveryPlan
}

/** @riviere-role http-response-formatter */
export function parsePlanningBoardGrouping(raw: string | undefined): PlanningBoardGrouping {
  if (raw === 'stage-by-stage') {
    return 'stage-by-stage'
  }
  return '5-grouped'
}

/** @riviere-role http-entrypoint */
export function createAllEpicsBoardEntrypoint(
  input: BoardsEntrypointInput,
): (context: Context) => Promise<Response> {
  const listExecutionRuns = new ListExecutionRuns(
    new ExecutionTelemetryLoader({
      listRunSummaries: async () => (await input.telemetry.loadRunSummaries()).runs,
      attribution: {
        listEpics: async () => (await input.listEpics.execute({})).epics,
        listTicketsByNumbers: async (numbers) =>
          (await input.issueTracker.loadTicketsByNumbers(numbers)).tickets,
      },
    }),
  )
  const getAllEpicsBoard = new GetAllEpicsBoard(
    new BoardSourceLoader({
      listEpicSummaries: async () => (await input.listEpics.execute({})).epics,
      listExecutionRuns: async () => (await listExecutionRuns.execute({})).runs,
      listTicketsByNumbers: async (numbers) =>
        (await input.issueTracker.loadTicketsByNumbers(numbers)).tickets,
      listChangeRequestsForTickets: async (numbers) =>
        (await input.issueTracker.loadChangeRequestsForTickets(numbers)).changeRequests,
      resolveTicketsIndividually: true,
      reportUnresolvedIssueNumbers:
        input.reportUnresolvedIssueNumbers ??
        ((lines) => lines.forEach((line) => console.error(line))),
    }),
  )
  return async (context) => {
    try {
      const result = await getAllEpicsBoard.execute({})
      return okResponse(context, result.board)
    } catch (error) {
      return boardsFailureResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createPlanningBoardEntrypoint(
  input: BoardsEntrypointInput,
): (context: Context) => Promise<Response> {
  const getPlanningBoard = new GetPlanningBoard(
    new BoardSourceLoader({
      listEpicSummaries: async () => (await input.listEpics.execute({})).epics,
      listExecutionRuns: async () => [],
      listTicketsByNumbers: async () => [],
      listChangeRequestsForTickets: async () => [],
    }),
  )
  return async (context) => {
    try {
      const result = await getPlanningBoard.execute({
        grouping: parsePlanningBoardGrouping(context.req.query('grouping')),
      })
      return okResponse(context, result.board)
    } catch (error) {
      return boardsFailureResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createExecutionBoardEntrypoint({
  boards: input,
  getEpicDeliveryPlan,
}: ExecutionBoardEntrypointInput): (context: Context) => Promise<Response> {
  const listExecutionRuns = new ListExecutionRuns(
    new ExecutionTelemetryLoader({
      listRunSummaries: async () => (await input.telemetry.loadRunSummaries()).runs,
      attribution: {
        listEpics: async () => (await input.listEpics.execute({})).epics,
        listTicketsByNumbers: async (numbers) =>
          (await input.issueTracker.loadTicketsByNumbers(numbers)).tickets,
      },
    }),
  )
  const getExecutionBoard = new GetExecutionBoard(
    new BoardSourceLoader({
      listEpicSummaries: async () => (await input.listEpics.execute({})).epics,
      listExecutionRuns: async () => (await listExecutionRuns.execute({})).runs,
      listTicketsByNumbers: async (numbers) =>
        (await input.issueTracker.loadTicketsByNumbers(numbers)).tickets,
      listChangeRequestsForTickets: async (numbers) =>
        (await input.issueTracker.loadChangeRequestsForTickets(numbers)).changeRequests,
      resolveTicketsIndividually: true,
      reportUnresolvedIssueNumbers:
        input.reportUnresolvedIssueNumbers ??
        ((lines) => lines.forEach((line) => console.error(line))),
    }),
    new TicketsToBuildLoader({
      listEpicSummaries: async () => (await input.listEpics.execute({})).epics,
      listDeliverables: async (epicSlug) =>
        ((await getEpicDeliveryPlan.execute({ epicSlug })).plannedMilestones ?? []).flatMap(
          (milestone) => milestone.deliverables,
        ),
      listOpenTickets: async () => (await input.issueTracker.loadOpenTickets()).tickets,
      listChangeRequestsForTickets: async (numbers) =>
        (await input.issueTracker.loadChangeRequestsForTickets(numbers)).changeRequests,
    }),
  )
  return async (context) => {
    try {
      const epicSlug = context.req.query('epic')
      const result = await getExecutionBoard.execute(epicSlug === undefined ? {} : { epicSlug })
      return okResponse(context, result.board)
    } catch (error) {
      return boardsFailureResponse(context, error)
    }
  }
}

/** @riviere-role http-entrypoint */
export function createShippedArchiveEntrypoint(
  input: BoardsEntrypointInput,
): (context: Context) => Promise<Response> {
  const getShippedArchive = new GetShippedArchive(
    new BoardSourceLoader({
      listEpicSummaries: async () => (await input.listEpics.execute({})).epics,
      listExecutionRuns: async () => [],
      listTicketsByNumbers: async (numbers) =>
        (await input.issueTracker.loadTicketsByNumbers(numbers)).tickets,
      listChangeRequestsForTickets: async (numbers) =>
        (await input.issueTracker.loadChangeRequestsForTickets(numbers)).changeRequests,
      resolveTicketsIndividually: true,
      reportUnresolvedIssueNumbers:
        input.reportUnresolvedIssueNumbers ??
        ((lines) => lines.forEach((line) => console.error(line))),
    }),
  )
  return async (context) => {
    try {
      const result = await getShippedArchive.execute({})
      return okResponse(context, result.archive)
    } catch (error) {
      return boardsFailureResponse(context, error)
    }
  }
}
