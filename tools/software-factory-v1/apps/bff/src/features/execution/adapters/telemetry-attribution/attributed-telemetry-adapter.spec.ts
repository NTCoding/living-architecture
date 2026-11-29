import type { ExecutionTelemetryPort } from '@software-factory/execution-telemetry-domain-model'
import type {
  ExecutionRunSummary,
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'
import type { EpicListQueryModel, ListEpicsInput } from '@software-factory/planning-use-cases'
import type { EpicSummary } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { AttributedTelemetryAdapter } from './attributed-telemetry-adapter'

const RUN: ExecutionRunSummary = {
  runId: 'issue-501-35',
  issueNumber: 501,
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 600,
  hasAnomaly: false,
  steps: [],
  verdicts: [],
  updatedAt: '2026-10-26T19:30:00.000Z',
}

const EPIC: EpicSummary = {
  slug: 'software-factory-ux',
  code: 'EP-15',
  title: 'Software Factory UX',
  summary: 'Collaborative PRD workspace.',
  stage: 'prd-approval',
  archiveState: 'active',
  openThreadCount: 0,
  unreadAgentEditCount: 0,
  activeDocType: 'prd',
  githubIssueNumbers: [501, 502],
  updatedAt: '2026-11-28T10:15:00.000Z',
}

class StubTelemetry implements ExecutionTelemetryPort {
  async listRunSummaries(): Promise<readonly ExecutionRunSummary[]> {
    return [RUN]
  }

  async getRunSpansAndTokens(): Promise<RunSpansAndTokens | null> {
    return { runId: RUN.runId, totalTokens: 0, spans: [] }
  }

  async getRunToolCalls(): Promise<RunToolCalls | null> {
    return { runId: RUN.runId, totalCalls: 0, calls: [] }
  }

  async getRunTranscripts(runId: string, agentId?: string): Promise<RunTranscripts | null> {
    if (agentId === undefined) {
      return { runId, messages: [] }
    }
    return {
      runId,
      messages: [{ agentId, role: 'user', content: 'hello', createdAt: RUN.updatedAt }],
    }
  }
}

class StubEpicList {
  constructor(private readonly epics: readonly EpicSummary[]) {}

  async execute(input: ListEpicsInput): Promise<EpicListQueryModel> {
    const archived = input.archiveState === 'shipped' ? [] : this.epics
    return { epics: archived }
  }
}

function createAdapter(epics: readonly EpicSummary[]): AttributedTelemetryAdapter {
  return new AttributedTelemetryAdapter(new StubTelemetry(), new StubEpicList(epics))
}

describe('AttributedTelemetryAdapter', () => {
  it('adds the epic slug and title to a run that names an epic issue', async () => {
    const adapter = createAdapter([EPIC])

    const summaries = await adapter.listRunSummaries()

    expect(summaries[0]?.epicSlug).toBe('software-factory-ux')
    expect(summaries[0]?.title).toBe('Software Factory UX')
  })

  it('leaves a run without an epic untouched', async () => {
    const adapter = createAdapter([])

    const summaries = await adapter.listRunSummaries()

    expect(summaries[0]).toStrictEqual(RUN)
  })

  it('passes the lazy reads through to the telemetry port', async () => {
    const adapter = createAdapter([EPIC])

    expect(await adapter.getRunSpansAndTokens('issue-501-35')).toStrictEqual({
      runId: 'issue-501-35',
      totalTokens: 0,
      spans: [],
    })
    expect(await adapter.getRunToolCalls('issue-501-35')).toStrictEqual({
      runId: 'issue-501-35',
      totalCalls: 0,
      calls: [],
    })
    expect(await adapter.getRunTranscripts('issue-501-35')).toStrictEqual({
      runId: 'issue-501-35',
      messages: [],
    })
  })
})
