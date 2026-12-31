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

const RUN_SPAN = workflowRunSpan('issue-501-35', RUN.createdAt, RUN.updatedAt)

const PLANNER_MESSAGE: MessageSeed = {
  id: 'm1',
  threadId: 'issue-501-planner',
  role: 'user',
  type: 'v2',
  content: JSON.stringify({ format: 2, parts: [{ type: 'text', text: 'Plan issue 501.' }] }),
  createdAt: '2026-10-26T19:01:00.000Z',
}

function storageWith(recording: {
  readonly runs?: readonly RunSeed[]
  readonly spans?: readonly SpanSeed[]
  readonly messages?: readonly MessageSeed[]
}): MastraSqliteTelemetryStorageClient {
  const sandbox = new SandboxDatabase()
  sandbox.seed(recording.runs ?? [], recording.spans ?? [], recording.messages ?? [])
  return new MastraSqliteTelemetryStorageClient(sandbox.client)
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
        runs: [RUN],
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
          hasAnomaly: false,
          steps: [
            {
              step: 'implement',
              label: 'Implement',
              durationSeconds: 180,
              isAnomaly: false,
              status: 'completed',
            },
          ],
          verdicts: [],
          updatedAt: '2026-10-26T19:30:00.000Z',
        },
      ])
    })

    it('reports a run without an ended workflow run span as running', async () => {
      const storage = storageWith({
        runs: [RUN],
        spans: [
          workflowRunSpan('issue-501-35', RUN.createdAt, null),
          stepSpan('issue-501-35', 's1', 'implement', RUN.createdAt, null),
        ],
      })

      const summaries = await storage.listRunSummaries()

      expect(summaries.map((summary) => summary.status)).toStrictEqual(['running'])
    })

    it('reports a run with an error on a step span as failed', async () => {
      const storage = storageWith({
        runs: [RUN],
        spans: [
          RUN_SPAN,
          stepSpan('issue-501-35', 's1', 'implement', RUN.createdAt, RUN.updatedAt, 'spawn failed'),
        ],
      })

      const summaries = await storage.listRunSummaries()

      expect(summaries.map((summary) => summary.status)).toStrictEqual(['failed'])
    })

    it.each([
      { runEndedAt: null, durationSeconds: 1800 },
      { runEndedAt: '2026-10-26T19:20:00.000Z', durationSeconds: 1800 },
      { runEndedAt: '2026-10-26T19:40:00.000Z', durationSeconds: 2400 },
    ])(
      'measures an open step as $durationSeconds seconds when the run ended at $runEndedAt',
      async ({ runEndedAt, durationSeconds }) => {
        const storage = storageWith({
          runs: [RUN],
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

    it('measures an open agent run until the workflow run was last active', async () => {
      const storage = storageWith({
        runs: [RUN],
        spans: [RUN_SPAN, agentSpan('a1', 'implementer', '2026-10-26T19:05:00.000Z', null)],
      })

      const details = await storage.getRunSpansAndTokens('issue-501-35')

      expect(details?.spans.map((span) => span.durationSeconds)).toStrictEqual([1500])
    })

    it('returns null for a run that is not in the database', async () => {
      expect(await storageWith({}).getRunSpansAndTokens('issue-999-1')).toBeNull()
    })
  })

  describe('getRunToolCalls', () => {
    it('numbers the tool calls in the order in which they started', async () => {
      const storage = storageWith({
        runs: [RUN],
        spans: [
          RUN_SPAN,
          toolCallSpan('t2', 'execute', '2026-10-26T19:02:00.000Z', '2026-10-26T19:02:04.000Z'),
          toolCallSpan('t1', 'read', '2026-10-26T19:01:00.000Z', '2026-10-26T19:01:00.250Z'),
        ],
      })

      expect(await storage.getRunToolCalls('issue-501-35')).toStrictEqual({
        runId: 'issue-501-35',
        totalCalls: 2,
        calls: [
          { index: 1, toolName: 'read', durationMs: 250 },
          { index: 2, toolName: 'execute', durationMs: 4000 },
        ],
      })
    })

    it('reports a tool call that has not ended with a duration of zero', async () => {
      const storage = storageWith({
        runs: [RUN],
        spans: [RUN_SPAN, toolCallSpan('t1', 'read', '2026-10-26T19:03:00.000Z', null)],
      })

      const details = await storage.getRunToolCalls('issue-501-35')

      expect(details?.calls.map((call) => call.durationMs)).toStrictEqual([0])
    })

    it('returns null for a run that is not in the database', async () => {
      expect(await storageWith({}).getRunToolCalls('issue-999-1')).toBeNull()
    })
  })

  describe('getRunTranscripts', () => {
    it('returns the messages of a thread that was active during the run', async () => {
      const storage = storageWith({
        runs: [RUN],
        spans: [
          RUN_SPAN,
          agentSpan('a1', 'planner', '2026-10-26T19:01:00.000Z', null, 'issue-501-planner'),
        ],
        messages: [
          PLANNER_MESSAGE,
          { ...PLANNER_MESSAGE, id: 'm2', threadId: 'issue-777-planner' },
        ],
      })

      expect(await storage.getRunTranscripts('issue-501-35')).toStrictEqual({
        runId: 'issue-501-35',
        messages: [
          {
            agentId: 'issue-501-planner',
            role: 'user',
            content: 'Plan issue 501.',
            createdAt: '2026-10-26T19:01:00.000Z',
          },
        ],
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
