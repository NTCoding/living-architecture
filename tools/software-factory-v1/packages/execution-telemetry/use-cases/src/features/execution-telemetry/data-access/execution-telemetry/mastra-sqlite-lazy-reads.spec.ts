import { afterEach, describe, expect, it } from 'vitest'
import {
  agentSpan,
  modelCallSpan,
  SandboxDatabase,
  removeSandboxes,
  toolCallSpan,
  workflowRunSpan,
} from './__fixtures__/mastra-sqlite-sandbox'

afterEach(removeSandboxes)

const RUN = {
  runId: 'issue-501-35',
  createdAt: '2026-10-26T19:00:00.000Z',
  updatedAt: '2026-10-26T19:30:00.000Z',
} as const

const RUN_SPAN = workflowRunSpan(
  'issue-501-35',
  '2026-10-26T19:00:00.000Z',
  '2026-10-26T19:30:00.000Z',
)

describe('MastraSqliteTelemetryLoader', () => {
  describe('loadRunSpansAndTokens', () => {
    it('summarises the agent runs that happened while the workflow run was open', async () => {
      const sandbox = new SandboxDatabase()
      sandbox.seed(
        [RUN],
        [
          RUN_SPAN,
          agentSpan('a1', 'planner', '2026-10-26T19:01:00.000Z', '2026-10-26T19:03:00.000Z'),
          agentSpan('a2', 'planner', '2026-10-26T19:03:00.000Z', '2026-10-26T19:04:00.000Z'),
          agentSpan('a3', 'implementer', '2026-10-26T19:05:00.000Z', null),
          agentSpan(
            'a4',
            'implementer',
            '2026-10-26T19:06:00.000Zjunk',
            '2026-10-26T19:07:00.000Z',
          ),
          agentSpan('outside', 'planner', '2026-10-26T21:00:00.000Z', '2026-10-26T21:01:00.000Z'),
          agentSpan('a5', 'reviewer', '2026-10-26T19:08:00.000Z', '2026-10-26T19:09:00.000Z'),
          modelCallSpan('a1', '2026-10-26T19:01:00.000Z', { inputTokens: 900, outputTokens: 100 }),
          modelCallSpan('a2', '2026-10-26T19:03:00.000Z', { inputTokens: 400, outputTokens: 50 }),
          modelCallSpan('a3', '2026-10-26T19:05:00.000Z', undefined),
          modelCallSpan('outside', '2026-10-26T21:00:00.000Z', {
            inputTokens: 7000,
            outputTokens: 7000,
          }),
        ],
        [],
      )

      const spans = (await sandbox.loader.loadRunSpansAndTokens('issue-501-35')).spansAndTokens

      expect(spans).toStrictEqual({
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
            spanId: 'agent:implementer',
            name: 'implementer',
            durationSeconds: 1500,
            tokensUsed: 0,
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

    it('returns null when the run is not in the database', async () => {
      const sandbox = new SandboxDatabase()
      sandbox.seed([], [], [])

      const spans = (await sandbox.loader.loadRunSpansAndTokens('issue-999-1')).spansAndTokens

      expect(spans).toBeNull()
    })
  })

  describe('loadRunToolCalls', () => {
    it('lists the tool calls in the order they started', async () => {
      const sandbox = new SandboxDatabase()
      sandbox.seed(
        [RUN],
        [
          RUN_SPAN,
          toolCallSpan(
            't1',
            'mastra_workspace_read_file',
            '2026-10-26T19:01:00.000Z',
            '2026-10-26T19:01:00.250Z',
          ),
          toolCallSpan(
            't2',
            'mastra_workspace_execute_command',
            '2026-10-26T19:02:00.000Z',
            '2026-10-26T19:02:04.000Z',
          ),
          toolCallSpan('t3', 'mastra_workspace_read_file', '2026-10-26T19:03:00.000Z', null),
          toolCallSpan(
            't4',
            'mastra_workspace_read_file',
            '2026-10-26T19:04:00.000Zjunk',
            '2026-10-26T19:05:00.000Z',
          ),
        ],
        [],
      )

      const toolCalls = (await sandbox.loader.loadRunToolCalls('issue-501-35')).toolCalls

      expect(toolCalls?.totalCalls).toBe(4)
      expect(toolCalls?.calls).toStrictEqual([
        { index: 1, toolName: 'mastra_workspace_read_file', durationMs: 250 },
        { index: 2, toolName: 'mastra_workspace_execute_command', durationMs: 4000 },
        { index: 3, toolName: 'mastra_workspace_read_file', durationMs: 0 },
        { index: 4, toolName: 'mastra_workspace_read_file', durationMs: 0 },
      ])
    })

    it('returns null when the run is not in the database', async () => {
      const sandbox = new SandboxDatabase()
      sandbox.seed([], [], [])

      const toolCalls = (await sandbox.loader.loadRunToolCalls('issue-999-1')).toolCalls

      expect(toolCalls).toBeNull()
    })
  })

  describe('loadRunTranscripts', () => {
    it('reads the messages of every thread that was active during the run', async () => {
      const sandbox = new SandboxDatabase()
      sandbox.seed(
        [RUN],
        [
          RUN_SPAN,
          agentSpan(
            'a1',
            'planner',
            '2026-10-26T19:01:00.000Z',
            '2026-10-26T19:02:00.000Z',
            'issue-501-planner',
          ),
        ],
        [
          {
            id: 'm1',
            threadId: 'issue-501-planner',
            role: 'user',
            type: 'v2',
            content: JSON.stringify({
              format: 2,
              parts: [
                { type: 'text', text: 'Implement issue 501.' },
                { type: 'reasoning', reasoning: 'Thinking' },
                { type: 'tool-invocation', toolInvocation: {} },
              ],
            }),
            createdAt: '2026-10-26T19:01:00.000Z',
          },
          {
            id: 'm2',
            threadId: 'issue-501-planner',
            role: 'assistant',
            type: 'text',
            content: 'Plain text answer',
            createdAt: '2026-10-26T19:01:30.000Z',
          },
        ],
      )

      const transcripts = (await sandbox.loader.loadRunTranscripts('issue-501-35')).transcripts

      expect(transcripts?.messages).toStrictEqual([
        {
          agentId: 'issue-501-planner',
          role: 'user',
          content: 'Implement issue 501.\n\n[reasoning]\n\n[tool-invocation]',
          createdAt: '2026-10-26T19:01:00.000Z',
        },
        {
          agentId: 'issue-501-planner',
          role: 'assistant',
          content: 'Plain text answer',
          createdAt: '2026-10-26T19:01:30.000Z',
        },
      ])
    })

    it('keeps the raw content when a v2 message cannot be split into parts', async () => {
      const sandbox = new SandboxDatabase()
      sandbox.seed(
        [RUN],
        [
          RUN_SPAN,
          agentSpan(
            'a1',
            'planner',
            '2026-10-26T19:01:00.000Z',
            '2026-10-26T19:02:00.000Z',
            'issue-501-planner',
          ),
        ],
        [
          {
            id: 'm1',
            threadId: 'issue-501-planner',
            role: 'assistant',
            type: 'v2',
            content: 'not json',
            createdAt: '2026-10-26T19:01:00.000Z',
          },
          {
            id: 'm2',
            threadId: 'issue-501-planner',
            role: 'assistant',
            type: 'v2',
            content: JSON.stringify({ format: 2, parts: 'not-an-array' }),
            createdAt: '2026-10-26T19:01:30.000Z',
          },
        ],
      )

      const transcripts = (await sandbox.loader.loadRunTranscripts('issue-501-35')).transcripts

      expect(transcripts?.messages.map((message) => message.content)).toStrictEqual([
        'not json',
        '{"format":2,"parts":"not-an-array"}',
      ])
    })

    it('filters the messages by agent when an agent id is given', async () => {
      const sandbox = new SandboxDatabase()
      sandbox.seed(
        [RUN],
        [
          RUN_SPAN,
          agentSpan(
            'a1',
            'planner',
            '2026-10-26T19:01:00.000Z',
            '2026-10-26T19:02:00.000Z',
            'issue-501-planner',
          ),
          agentSpan(
            'a2',
            'implementer',
            '2026-10-26T19:02:00.000Z',
            '2026-10-26T19:03:00.000Z',
            'issue-501-implementer',
          ),
        ],
        [
          {
            id: 'm1',
            threadId: 'issue-501-planner',
            role: 'user',
            type: 'text',
            content: 'plan please',
            createdAt: '2026-10-26T19:01:00.000Z',
          },
          {
            id: 'm2',
            threadId: 'issue-501-implementer',
            role: 'user',
            type: 'text',
            content: 'implement please',
            createdAt: '2026-10-26T19:02:00.000Z',
          },
        ],
      )

      const transcripts = (
        await sandbox.loader.loadRunTranscripts('issue-501-35', 'issue-501-implementer')
      ).transcripts

      expect(transcripts?.messages).toStrictEqual([
        {
          agentId: 'issue-501-implementer',
          role: 'user',
          content: 'implement please',
          createdAt: '2026-10-26T19:02:00.000Z',
        },
      ])
    })

    it('returns no messages when the run touched no transcript thread', async () => {
      const sandbox = new SandboxDatabase()
      sandbox.seed([RUN], [RUN_SPAN], [])

      const transcripts = (await sandbox.loader.loadRunTranscripts('issue-501-35')).transcripts

      expect(transcripts).toStrictEqual({ runId: 'issue-501-35', messages: [] })
    })

    it('returns null when the run is not in the database', async () => {
      const sandbox = new SandboxDatabase()
      sandbox.seed([], [], [])

      const transcripts = (await sandbox.loader.loadRunTranscripts('issue-999-1')).transcripts

      expect(transcripts).toBeNull()
    })
  })
})
