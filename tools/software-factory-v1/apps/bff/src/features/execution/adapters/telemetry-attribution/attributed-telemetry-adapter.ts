import type { ExecutionTelemetryPort } from '@software-factory/execution-telemetry-domain-model'
import type {
  ExecutionRunSummary,
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'
import type { EpicListQueryModel, ListEpicsInput } from '@software-factory/planning-use-cases'
import type { EpicSummary } from '@software-factory/planning-published-language'

interface EpicSummaryQuery {
  execute(input: ListEpicsInput): Promise<EpicListQueryModel>
}

/**
 * @riviere-role domain-port-adapter
 * @riviere-role-justification The BFF joins the epic and the title onto execution telemetry rows, because the telemetry database is not the system of record for either.
 */
export class AttributedTelemetryAdapter implements ExecutionTelemetryPort {
  constructor(
    private readonly telemetry: ExecutionTelemetryPort,
    private readonly listEpics: EpicSummaryQuery,
  ) {}

  async listRunSummaries(): Promise<readonly ExecutionRunSummary[]> {
    const [runs, epics] = await Promise.all([
      this.telemetry.listRunSummaries(),
      this.listEpics.execute({}),
    ])
    return runs.map((run) => attributeRun(run, epics.epics))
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
): ExecutionRunSummary {
  const epic = epics.find((candidate) => candidate.githubIssueNumbers.includes(run.issueNumber))
  if (epic === undefined) {
    return run
  }
  return {
    ...run,
    epicSlug: epic.slug,
    title: epic.title,
  }
}
