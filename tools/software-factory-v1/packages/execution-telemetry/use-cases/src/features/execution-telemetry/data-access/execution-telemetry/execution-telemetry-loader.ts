import { AttributedRun } from '@software-factory/execution-telemetry-domain-model'
import type { ExecutionRunSummariesSnapshot } from '../../queries/execution-run-summaries-snapshot'
import type { ExecutionTelemetrySources } from '../../queries/execution-telemetry-sources'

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
      runs: runs.map((run) => AttributedRun.fromRun(run, { epics, tickets }).toSummary()),
    }
  }
}
