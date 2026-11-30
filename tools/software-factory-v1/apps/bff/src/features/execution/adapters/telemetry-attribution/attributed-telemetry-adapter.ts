import type { ExecutionTelemetryPort } from '@software-factory/execution-telemetry-domain-model'
import type {
  ExecutionRunSummary,
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'
import type { IssueTrackerPort } from '@software-factory/issue-tracking-domain-model'
import type { TrackedTicket } from '@software-factory/issue-tracking-published-language'
import type { EpicListQueryModel, ListEpicsInput } from '@software-factory/planning-use-cases'
import type { EpicSummary } from '@software-factory/planning-published-language'

interface EpicSummaryQuery {
  execute(input: ListEpicsInput): Promise<EpicListQueryModel>
}

/**
 * @riviere-role domain-port-adapter
 * @riviere-role-justification The BFF adds the epic slug and the ticket title to execution telemetry rows, because the telemetry database is the system of record for neither. The ticket title comes from the issue tracker, so a run is named after its own ticket rather than after its epic.
 */
export class AttributedTelemetryAdapter implements ExecutionTelemetryPort {
  constructor(
    private readonly telemetry: ExecutionTelemetryPort,
    private readonly listEpics: EpicSummaryQuery,
    private readonly issueTracker: IssueTrackerPort,
  ) {}

  async listRunSummaries(): Promise<readonly ExecutionRunSummary[]> {
    const [runs, epics] = await Promise.all([
      this.telemetry.listRunSummaries(),
      this.listEpics.execute({}),
    ])
    if (runs.length === 0) {
      return runs
    }
    const tickets = await this.issueTracker.listTicketsByNumbers(runs.map((run) => run.issueNumber))
    return runs.map((run) => attributeRun(run, epics.epics, tickets))
  }

  getRunSpansAndTokens(runId: string): Promise<RunSpansAndTokens | null> {
    return this.telemetry.getRunSpansAndTokens(runId)
  }

  getRunToolCalls(runId: string): Promise<RunToolCalls | null> {
    return this.telemetry.getRunToolCalls(runId)
  }

  getRunTranscripts(runId: string, agentId?: string): Promise<RunTranscripts | null> {
    return this.telemetry.getRunTranscripts(runId, agentId)
  }
}

function attributeRun(
  run: ExecutionRunSummary,
  epics: readonly EpicSummary[],
  tickets: readonly TrackedTicket[],
): ExecutionRunSummary {
  const epic = epics.find((candidate) => candidate.githubIssueNumbers.includes(run.issueNumber))
  const ticket = tickets.find((candidate) => candidate.number === run.issueNumber)
  return {
    ...run,
    ...(epic === undefined ? {} : { epicSlug: epic.slug }),
    ...(ticket === undefined ? {} : { title: ticket.title, issueUrl: ticket.url }),
  }
}
