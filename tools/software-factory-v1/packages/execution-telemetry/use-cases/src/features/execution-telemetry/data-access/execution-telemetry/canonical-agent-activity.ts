import type {
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'

/** @riviere-role data-access-model */
export interface AgentActivityFixtures {
  readonly spansByRun: Readonly<Record<string, RunSpansAndTokens>>
  readonly toolCallsByRun: Readonly<Record<string, RunToolCalls>>
  readonly transcriptsByRun: Readonly<Record<string, RunTranscripts>>
}

/**
 * What the agents of every started test run did.
 *
 * @riviere-role data-access-storage
 */
export function canonicalAgentActivity(): AgentActivityFixtures {
  const spansByRun: AgentActivityFixtures['spansByRun'] = {
    'run-409': {
      runId: 'run-409',
      totalTokens: 56000,
      spans: [
        {
          spanId: 'sp-1',
          name: 'waitForReviewer(coderabbit)',
          durationSeconds: 1324,
          tokensUsed: 0,
          detail: '22m 04s (44 polls, rate-limit backoff)',
        },
        {
          spanId: 'sp-2',
          name: 'code-review.generate',
          durationSeconds: 228,
          tokensUsed: 24200,
          detail: '3m 48s (24.2k tok)',
        },
        {
          spanId: 'sp-3',
          name: 'implementer.address-feedback',
          durationSeconds: 260,
          tokensUsed: 31800,
          detail: '4m 20s (31.8k tok)',
        },
      ],
    },
    'run-410': {
      runId: 'run-410',
      totalTokens: 2864900,
      spans: [
        {
          spanId: 'sp-410-1',
          name: 'planner.draft-plan',
          durationSeconds: 95,
          tokensUsed: 118400,
          detail: '1m 35s (118.4k tok)',
        },
        {
          spanId: 'sp-410-2',
          name: 'implementer.implement-plan',
          durationSeconds: 340,
          tokensUsed: 2746500,
          detail: '5m 40s (2.7m tok)',
        },
      ],
    },
    'run-411': {
      runId: 'run-411',
      totalTokens: 2073200,
      spans: [
        {
          spanId: 'sp-411-1',
          name: 'planner.draft-plan',
          durationSeconds: 115,
          tokensUsed: 131200,
          detail: '1m 55s (131.2k tok)',
        },
        {
          spanId: 'sp-411-2',
          name: 'implementer.implement-plan',
          durationSeconds: 570,
          tokensUsed: 1942000,
          detail: '9m 30s (1.9m tok)',
        },
      ],
    },
    'run-407': {
      runId: 'run-407',
      totalTokens: 2710700,
      spans: [
        {
          spanId: 'sp-407-1',
          name: 'planner.draft-plan',
          durationSeconds: 110,
          tokensUsed: 97300,
          detail: '1m 50s (97.3k tok)',
        },
        {
          spanId: 'sp-407-2',
          name: 'implementer.implement-plan',
          durationSeconds: 430,
          tokensUsed: 2210800,
          detail: '7m 10s (2.2m tok)',
        },
        {
          spanId: 'sp-407-3',
          name: 'code-review.review',
          durationSeconds: 148,
          tokensUsed: 402600,
          detail: '2m 28s (402.6k tok)',
        },
      ],
    },
    'run-503': {
      runId: 'run-503',
      totalTokens: 1793100,
      spans: [
        {
          spanId: 'sp-503-1',
          name: 'planner.draft-plan',
          durationSeconds: 95,
          tokensUsed: 104900,
          detail: '1m 35s (104.9k tok)',
        },
        {
          spanId: 'sp-503-2',
          name: 'implementer.implement-plan',
          durationSeconds: 340,
          tokensUsed: 1688200,
          detail: '5m 40s (1.7m tok)',
        },
      ],
    },
  }

  const toolCallsByRun: AgentActivityFixtures['toolCallsByRun'] = {
    'run-409': {
      runId: 'run-409',
      totalCalls: 47,
      calls: [
        {
          index: 1,
          toolName: 'read_file',
          durationMs: 18,
        },
        {
          index: 2,
          toolName: 'run_command',
          durationMs: 4100,
        },
        {
          index: 3,
          toolName: 'waitForReviewer',
          durationMs: 1324000,
        },
      ],
    },
    'run-410': {
      runId: 'run-410',
      totalCalls: 64,
      calls: [
        { index: 1, toolName: 'read_file', durationMs: 12 },
        { index: 2, toolName: 'grep', durationMs: 41 },
        { index: 3, toolName: 'read_file', durationMs: 9 },
        { index: 4, toolName: 'write_file', durationMs: 6 },
        { index: 5, toolName: 'execute_command', durationMs: 18400 },
        { index: 6, toolName: 'edit_file', durationMs: 7 },
        { index: 7, toolName: 'execute_command', durationMs: 22100 },
      ],
    },
    'run-411': {
      runId: 'run-411',
      totalCalls: 52,
      calls: [
        { index: 1, toolName: 'read_file', durationMs: 11 },
        { index: 2, toolName: 'read_file', durationMs: 14 },
        { index: 3, toolName: 'grep', durationMs: 38 },
        { index: 4, toolName: 'execute_command', durationMs: 9200 },
        { index: 5, toolName: 'write_file', durationMs: 5 },
        { index: 6, toolName: 'execute_command', durationMs: 16800 },
        { index: 7, toolName: 'ask_user', durationMs: 140 },
      ],
    },
    'run-407': {
      runId: 'run-407',
      totalCalls: 71,
      calls: [
        { index: 1, toolName: 'grep', durationMs: 52 },
        { index: 2, toolName: 'read_file', durationMs: 13 },
        { index: 3, toolName: 'edit_file', durationMs: 8 },
        { index: 4, toolName: 'edit_file', durationMs: 6 },
        { index: 5, toolName: 'execute_command', durationMs: 31200 },
        { index: 6, toolName: 'execute_command', durationMs: 18900 },
      ],
    },
    'run-503': {
      runId: 'run-503',
      totalCalls: 43,
      calls: [
        { index: 1, toolName: 'read_file', durationMs: 16 },
        { index: 2, toolName: 'read_file', durationMs: 12 },
        { index: 3, toolName: 'write_file', durationMs: 7 },
        { index: 4, toolName: 'execute_command', durationMs: 14300 },
        { index: 5, toolName: 'edit_file', durationMs: 5 },
      ],
    },
  }

  const transcriptsByRun: AgentActivityFixtures['transcriptsByRun'] = {
    'run-409': {
      runId: 'run-409',
      messages: [
        {
          agentId: 'code-review',
          role: 'assistant',
          content:
            'riviere-project-repository.ts:84 — Reject workflow names starting with a hyphen.',
          createdAt: '2026-11-28T11:20:00.000Z',
        },
        {
          agentId: 'implementer',
          role: 'assistant',
          content: 'Updated regex to /^[a-z0-9][a-z0-9-]*$/ and added unit specs.',
          createdAt: '2026-11-28T11:24:00.000Z',
        },
      ],
    },
    'run-410': {
      runId: 'run-410',
      messages: [
        {
          agentId: 'planner',
          role: 'assistant',
          content:
            'The log has 3 parts: the line that a stage writes, the place where the runner calls it, and the JSON reporter.',
          createdAt: '2026-11-28T11:03:00.000Z',
        },
        {
          agentId: 'implementer',
          role: 'assistant',
          content:
            'I read how the runner goes through its stages. I start with the line that a stage writes.',
          createdAt: '2026-11-28T11:17:00.000Z',
        },
        {
          agentId: 'implementer',
          role: 'assistant',
          content:
            'The start and end lines work for extract and link. Next are validate and write.',
          createdAt: '2026-11-28T11:20:00.000Z',
        },
        {
          agentId: 'implementer',
          role: 'assistant',
          content:
            '2 tests fail, because they compare the output of the command word for word. I am changing them to the new lines.',
          createdAt: '2026-11-28T11:22:00.000Z',
        },
      ],
    },
    'run-411': {
      runId: 'run-411',
      messages: [
        {
          agentId: 'planner',
          role: 'assistant',
          content:
            'A snapshot is written after each stage. The next run reads the newest one that fits the configuration.',
          createdAt: '2026-11-28T11:07:00.000Z',
        },
        {
          agentId: 'implementer',
          role: 'assistant',
          content: 'The snapshot is written after extract and after link, and the tests pass.',
          createdAt: '2026-11-28T11:14:00.000Z',
        },
        {
          agentId: 'implementer',
          role: 'assistant',
          content:
            'The old checkpoint files have another format. I need a decision before I change it.',
          createdAt: '2026-11-28T11:18:00.000Z',
        },
      ],
    },
    'run-407': {
      runId: 'run-407',
      messages: [
        {
          agentId: 'implementer',
          role: 'assistant',
          content:
            'Nothing imports ExtractionProject any more. I removed the class and its 4 specs.',
          createdAt: '2026-11-28T10:38:00.000Z',
        },
        {
          agentId: 'code-review',
          role: 'assistant',
          content: 'I found no problems. Every caller uses RiviereProject.',
          createdAt: '2026-11-28T10:49:00.000Z',
        },
      ],
    },
    'run-503': {
      runId: 'run-503',
      messages: [
        {
          agentId: 'planner',
          role: 'assistant',
          content:
            'The editor comes first. The comments beside it need the positions that the editor gives them.',
          createdAt: '2026-11-28T10:06:00.000Z',
        },
        {
          agentId: 'implementer',
          role: 'assistant',
          content:
            'The editor saves Markdown without changing it. I am adding the comments beside the text now.',
          createdAt: '2026-11-28T10:13:00.000Z',
        },
      ],
    },
  }

  return { spansByRun, toolCallsByRun, transcriptsByRun }
}
