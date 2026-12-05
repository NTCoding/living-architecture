import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type {
  ExecutionRunSummariesSnapshot,
  ExecutionTelemetrySources,
  TelemetryAttributionEpic,
  TelemetryAttributionTicket,
} from '../../queries/execution-telemetry-snapshot'

/** @riviere-role query-model-loader */
export class ExecutionTelemetryLoader {
  constructor(private readonly sources: ExecutionTelemetrySources) {}

  async loadRunSummaries(): Promise<ExecutionRunSummariesSnapshot> {
    const attribution = this.sources.attribution
    if (attribution === undefined) {
      return { runs: await this.sources.listRunSummaries() }
    }
    const [runs, epics] = await Promise.all([
      this.sources.listRunSummaries(),
      attribution.listEpics(),
    ])
    if (runs.length === 0) {
      return { runs }
    }
    const tickets = await attribution.listTicketsByNumbers(runs.map((run) => run.issueNumber))
    return {
      runs: runs.map((run) => attributeRun(run, epics, tickets)),
    }
  }
}

function attributeRun(
  run: ExecutionRunSummary,
  epics: readonly TelemetryAttributionEpic[],
  tickets: readonly TelemetryAttributionTicket[],
): ExecutionRunSummary {
  const epic = epics.find((candidate) => candidate.githubIssueNumbers.includes(run.issueNumber))
  const ticket = tickets.find((candidate) => candidate.number === run.issueNumber)
  return {
    ...run,
    ...(epic === undefined ? {} : { epicSlug: epic.slug }),
    ...(ticket === undefined ? {} : { title: ticket.title, issueUrl: ticket.url }),
  }
}
