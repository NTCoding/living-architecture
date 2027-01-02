import { afterEach, describe, expect, it } from 'vitest'
import {
  agentSpan,
  modelCallSpan,
  removeSandboxes,
  SandboxDatabase,
  stepSpan,
  toolCallSpan,
  workflowRunSpan,
  type MessageSeed,
  type RunSeed,
  type SpanSeed,
} from '../../../../infra/external-clients/mastra-sqlite/__fixtures__/mastra-sqlite-sandbox'
import { MastraSqliteTelemetryStorageClient } from './mastra-sqlite-telemetry-storage-client'

afterEach(removeSandboxes)

const RUN = {
  runId: 'issue-501-35',
  createdAt: '2026-10-26T19:00:00.000Z',
  updatedAt: '2026-10-26T19:30:00.000Z',
} as const

const NOW_ISO = '2026-10-26T20:00:00.000Z'

const RUN_SPAN = workflowRunSpan('issue-501-35', RUN.createdAt, RUN.updatedAt)

const PLANNER_MESSAGE: MessageSeed = {
  id: 'm1',
  threadId: 'issue-501-planner',
  role: 'assistant',
  type: 'v2',
  content: JSON.stringify({ format: 2, parts: [{ type: 'text', text: 'The plan is ready.' }] }),
  createdAt: '2026-10-26T19:01:00.000Z',
}

function storageWith(recording: {
  readonly runs?: readonly RunSeed[]
  readonly spans?: readonly SpanSeed[]
  readonly messages?: readonly MessageSeed[]
}): MastraSqliteTelemetryStorageClient {
  const sandbox = new SandboxDatabase()
  sandbox.seed(recording.runs ?? [], recording.spans ?? [], recording.messages ?? [])
  return new MastraSqliteTelemetryStorageClient(
    sandbox.client,
    () => true,
    () => NOW_ISO,
  )
}

describe('MastraSqliteTelemetryStorageClient', () => {
  describe('listRunSummaries', () => {
    it('summarises only the newest run of an issue', async () => {
      const storage = storageWith({
        runs: [
          { ...RUN, runId: 'issue-501-34', createdAt: '2026-10-26T18:00:00.000Z' },
          RUN,
          { ...RUN, runId: 'issue-502-1', createdAt: '2026-10-26T17:00:00.000Z' },
        ],
      })

      const summaries = await storage.listRunSummaries()

      expect(summaries.map((summary) => summary.runId)).toStrictEqual([
        'issue-501-35',
        'issue-502-1',
      ])
    })

    it('leaves out a run whose id contains no issue number', async () => {
      const storage = storageWith({ runs: [{ ...RUN, runId: 'e34579ec-agentic-loop' }] })

      expect(await storage.listRunSummaries()).toStrictEqual([])
    })

    it('leaves out the runs of other workflows', async () => {
      const storage = storageWith({ runs: [{ ...RUN, workflowName: 'review-cycle' }] })

      expect(await storage.listRunSummaries()).toStrictEqual([])
    })

    it('builds the summary from the recorded workflow steps', async () => {
      const storage = storageWith({
        runs: [{ ...RUN, snapshot: { status: 'success' } }],
        spans: [
          RUN_SPAN,
          stepSpan(
            'issue-501-35',
            's1',
            'implement',
            '2026-10-26T19:00:00.000Z',
            '2026-10-26T19:03:00.000Z',
          ),
        ],
      })

      expect(await storage.listRunSummaries()).toStrictEqual([
        {
          runId: 'issue-501-35',
          issueNumber: 501,
          status: 'completed',
          boardColumn: 'implementing',
          totalDurationSeconds: 180,
          conversations: [],
          reviewFindings: [],
          steps: [
            {
              step: 'implement',
              label: 'Implement',
              durationSeconds: 180,
              status: 'completed',
            },
          ],
          verdicts: [],
          updatedAt: '2026-10-26T19:30:00.000Z',
        },
      ])
    })

    it.each([
      { recorded: 'running', status: 'running' },
      { recorded: 'waiting', status: 'running' },
      { recorded: 'suspended', status: 'suspended' },
      { recorded: 'success', status: 'completed' },
      { recorded: 'failed', status: 'failed' },
      { recorded: 'canceled', status: 'failed' },
    ])('reports a run recorded as $recorded as $status', async ({ recorded, status }) => {
      const storage = storageWith({
        runs: [{ ...RUN, snapshot: { status: recorded } }],
        spans: [stepSpan('issue-501-35', 's1', 'implement', RUN.createdAt, null)],
      })

      const summaries = await storage.listRunSummaries()

      expect(summaries.map((summary) => summary.status)).toStrictEqual([status])
    })

    it.each([
      { runEndedAt: null, durationSeconds: 1800 },
      { runEndedAt: '2026-10-26T19:20:00.000Z', durationSeconds: 1800 },
      { runEndedAt: '2026-10-26T19:40:00.000Z', durationSeconds: 2400 },
    ])(
      'measures an open step as $durationSeconds seconds when the run ended at $runEndedAt',
      async ({ runEndedAt, durationSeconds }) => {
        const storage = storageWith({
          runs: [{ ...RUN, snapshot: { status: 'suspended' } }],
          spans: [
            workflowRunSpan('issue-501-35', RUN.createdAt, runEndedAt),
            stepSpan('issue-501-35', 's1', 'implement', RUN.createdAt, null),
          ],
        })

        const summaries = await storage.listRunSummaries()

        expect(summaries.map((summary) => summary.totalDurationSeconds)).toStrictEqual([
          durationSeconds,
        ])
      },
    )

    it('measures the open step of a run that a process works on until now', async () => {
      const storage = storageWith({
        runs: [{ ...RUN, snapshot: { status: 'running' } }],
        spans: [stepSpan('issue-501-35', 's1', 'implement', RUN.createdAt, null)],
      })

      const [summary] = await storage.listRunSummaries()

      expect(summary?.totalDurationSeconds).toBe(3600)
    })
  })

  describe('getRunSpansAndTokens', () => {
    it('adds up the agent runs of each agent', async () => {
      const storage = storageWith({
        runs: [RUN],
        spans: [
          RUN_SPAN,
          agentSpan('a1', 'planner', '2026-10-26T19:01:00.000Z', '2026-10-26T19:03:00.000Z'),
          agentSpan('a2', 'planner', '2026-10-26T19:03:00.000Z', '2026-10-26T19:04:00.000Z'),
          agentSpan('a3', 'reviewer', '2026-10-26T19:08:00.000Z', '2026-10-26T19:09:00.000Z'),
          modelCallSpan('a1', '2026-10-26T19:01:00.000Z', { inputTokens: 900, outputTokens: 100 }),
          modelCallSpan('a2', '2026-10-26T19:03:00.000Z', { inputTokens: 400, outputTokens: 50 }),
        ],
      })

      expect(await storage.getRunSpansAndTokens('issue-501-35')).toStrictEqual({
        runId: 'issue-501-35',
        totalTokens: 1450,
        spans: [
          {
            spanId: 'agent:planner',
            name: 'planner',
            durationSeconds: 180,
            tokensUsed: 1450,
            detail: '2 agent runs',
          },
          {
            spanId: 'agent:reviewer',
            name: 'reviewer',
            durationSeconds: 60,
            tokensUsed: 0,
            detail: '1 agent run',
          },
        ],
      })
    })

    it('leaves out an agent run that started after the workflow run ended', async () => {
      const storage = storageWith({
        runs: [RUN],
        spans: [
          RUN_SPAN,
          agentSpan('a1', 'planner', '2026-10-26T21:00:00.000Z', '2026-10-26T21:01:00.000Z'),
          modelCallSpan('a1', '2026-10-26T21:00:00.000Z', { inputTokens: 7, outputTokens: 7 }),
        ],
      })

      expect(await storage.getRunSpansAndTokens('issue-501-35')).toStrictEqual({
        runId: 'issue-501-35',
        totalTokens: 0,
        spans: [],
      })
    })

    it('leaves out the agents that built another ticket at the same time', async () => {
      const at = '2026-10-26T19:01:00.000Z'
      const storage = storageWith({
        runs: [RUN],
        spans: [
          RUN_SPAN,
          agentSpan('a1', 'planner', at, at),
          agentSpan('a2', 'implementer', at, at, 'issue-5011-implementer'),
        ],
      })

      const details = await storage.getRunSpansAndTokens('issue-501-35')

      expect(details?.spans.map((span) => span.name)).toStrictEqual(['planner'])
    })

    it('contains the agents of a later run on the pull request of the ticket', async () => {
      const reviewedAt = '2026-10-26T20:30:00.000Z'
      const pullRequest = {
        pullRequestNumber: 579,
        pullRequestUrl: 'https://github.com/o/r/pull/579',
      }
      const storage = storageWith({
        runs: [
          {
            ...RUN,
            snapshot: {
              status: 'success',
              context: { 'open-pull-request': { status: 'success', output: pullRequest } },
            },
          },
          {
            ...RUN,
            workflowName: 'review-pull-request',
            runId: 'pull-request-579',
            createdAt: reviewedAt,
            updatedAt: '2026-10-26T20:40:00.000Z',
            snapshot: { status: 'success' },
          },
        ],
        spans: [
          RUN_SPAN,
          agentSpan('a1', 'bug-scanner', reviewedAt, reviewedAt, 'pull-request-579-bug-scanner'),
        ],
      })

      const details = await storage.getRunSpansAndTokens('issue-501-35')

      expect(details?.spans.map((span) => span.name)).toStrictEqual(['bug-scanner'])
    })

    it('measures an open agent run until the workflow run was last active', async () => {
      const storage = storageWith({
        runs: [{ ...RUN, snapshot: { status: 'suspended' } }],
        spans: [RUN_SPAN, agentSpan('a1', 'implementer', '2026-10-26T19:05:00.000Z', null)],
      })

      const details = await storage.getRunSpansAndTokens('issue-501-35')

      expect(details?.spans.map((span) => span.durationSeconds)).toStrictEqual([1500])
    })

    it('leaves out the time of an agent run that was cut off before its next run', async () => {
      const storage = storageWith({
        runs: [{ ...RUN, snapshot: { status: 'suspended' } }],
        spans: [
          RUN_SPAN,
          agentSpan('a1', 'implementer', '2026-10-26T19:05:00.000Z', null),
          agentSpan('a2', 'implementer', '2026-10-26T19:10:00.000Z', '2026-10-26T19:11:00.000Z'),
        ],
      })

      const details = await storage.getRunSpansAndTokens('issue-501-35')

      expect(details?.spans.map((span) => span.durationSeconds)).toStrictEqual([60])
    })

    it('returns null for a run that is not in the database', async () => {
      expect(await storageWith({}).getRunSpansAndTokens('issue-999-1')).toBeNull()
    })
  })

  describe('getRunToolCalls', () => {
    it('numbers the tool calls in the order in which they started and contains what each got', async () => {
      const storage = storageWith({
        runs: [RUN],
        spans: [
          RUN_SPAN,
          toolCallSpan('t2', 'execute', '2026-10-26T19:02:00.000Z', '2026-10-26T19:02:04.000Z'),
          toolCallSpan(
            't1',
            'mastra_workspace_read_file',
            '2026-10-26T19:01:00.000Z',
            '2026-10-26T19:01:00.250Z',
            { path: 'src/query.ts' },
          ),
        ],
      })

      expect(await storage.getRunToolCalls('issue-501-35')).toStrictEqual({
        runId: 'issue-501-35',
        totalCalls: 2,
        calls: [
          {
            index: 1,
            toolName: 'read_file',
            durationMs: 250,
            startedAt: '2026-10-26T19:01:00.000Z',
            subject: 'src/query.ts',
          },
          {
            index: 2,
            toolName: 'execute',
            durationMs: 4000,
            startedAt: '2026-10-26T19:02:00.000Z',
          },
        ],
      })
    })

    it('returns no duration for a tool call that has not ended', async () => {
      const storage = storageWith({
        runs: [RUN],
        spans: [RUN_SPAN, toolCallSpan('t1', 'read', '2026-10-26T19:03:00.000Z', null)],
      })

      const details = await storage.getRunToolCalls('issue-501-35')

      expect(details?.calls.map((call) => call.durationMs)).toStrictEqual([undefined])
    })

    it('returns null for a run that is not in the database', async () => {
      expect(await storageWith({}).getRunToolCalls('issue-999-1')).toBeNull()
    })
  })

  describe('getRunTranscripts', () => {
    it('returns what an agent of the ticket wrote during the run', async () => {
      const storage = storageWith({
        runs: [RUN],
        spans: [
          RUN_SPAN,
          agentSpan('a1', 'planner', '2026-10-26T19:01:00.000Z', null, 'issue-501-planner'),
        ],
        messages: [
          PLANNER_MESSAGE,
          { ...PLANNER_MESSAGE, id: 'm2', threadId: 'issue-777-planner' },
          { ...PLANNER_MESSAGE, id: 'm3', createdAt: '2026-10-25T19:01:00.000Z' },
        ],
      })

      expect(await storage.getRunTranscripts('issue-501-35')).toStrictEqual({
        runId: 'issue-501-35',
        messages: [
          {
            agentId: 'planner',
            role: 'assistant',
            content: 'The plan is ready.',
            createdAt: '2026-10-26T19:01:00.000Z',
          },
        ],
      })
    })

    it.each([
      { from: 'the instructions of the factory', message: { role: 'user' as const } },
      {
        from: 'a message with nothing but tool calls',
        message: { content: JSON.stringify({ format: 2, parts: [{ type: 'tool-invocation' }] }) },
      },
    ])('leaves out $from', async ({ message }) => {
      const storage = storageWith({
        runs: [RUN],
        spans: [
          RUN_SPAN,
          agentSpan('a1', 'planner', '2026-10-26T19:01:00.000Z', null, 'issue-501-planner'),
        ],
        messages: [{ ...PLANNER_MESSAGE, ...message }],
      })

      expect(await storage.getRunTranscripts('issue-501-35')).toStrictEqual({
        runId: 'issue-501-35',
        messages: [],
      })
    })

    it('returns no messages when no thread was active during the run', async () => {
      const storage = storageWith({ runs: [RUN], spans: [RUN_SPAN], messages: [PLANNER_MESSAGE] })

      expect(await storage.getRunTranscripts('issue-501-35')).toStrictEqual({
        runId: 'issue-501-35',
        messages: [],
      })
    })

    it('returns null for a run that is not in the database', async () => {
      expect(await storageWith({}).getRunTranscripts('issue-999-1')).toBeNull()
    })
  })
})
