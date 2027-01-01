import type {
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'

/** @riviere-role data-access-model */
export interface AgentActivityFixtureSeed {
  readonly spansByRun: Readonly<Record<string, RunSpansAndTokens>>
  readonly toolCallsByRun: Readonly<Record<string, RunToolCalls>>
  readonly transcriptsByRun: Readonly<Record<string, RunTranscripts>>
}

const SPANS_BY_RUN: AgentActivityFixtureSeed['spansByRun'] = {
  'run-409': {
    runId: 'run-409',
    totalTokens: 74300,
    spans: [
      {
        spanId: 'sp-1',
        name: 'task-check',
        durationSeconds: 1324,
        tokensUsed: 18300,
        detail: 'Read every file of the change',
      },
      {
        spanId: 'sp-2',
        name: 'code-review',
        durationSeconds: 228,
        tokensUsed: 24200,
        detail: '3m 48s (24.2k tok)',
      },
      {
        spanId: 'sp-3',
        name: 'implementer',
        durationSeconds: 260,
        tokensUsed: 31800,
        detail: '4m 20s (31.8k tok)',
      },
    ],
  },
  'run-410': {
    runId: 'run-410',
    totalTokens: 39300,
    spans: [
      {
        spanId: 'sp-410-1',
        name: 'planner',
        durationSeconds: 92,
        tokensUsed: 12400,
        detail: 'Wrote the plan',
      },
      {
        spanId: 'sp-410-2',
        name: 'implementer',
        durationSeconds: 330,
        tokensUsed: 26900,
        detail: 'Writes the code',
      },
    ],
  },
  'run-411': {
    runId: 'run-411',
    totalTokens: 30600,
    spans: [
      {
        spanId: 'sp-411-1',
        name: 'planner',
        durationSeconds: 110,
        tokensUsed: 11200,
        detail: 'Wrote the plan',
      },
      {
        spanId: 'sp-411-2',
        name: 'implementer',
        durationSeconds: 570,
        tokensUsed: 19400,
        detail: 'Suspended awaiting schema decision',
      },
    ],
  },
  'run-503': {
    runId: 'run-503',
    totalTokens: 36000,
    spans: [
      {
        spanId: 'sp-503-1',
        name: 'planner',
        durationSeconds: 90,
        tokensUsed: 11200,
        detail: 'Wrote the plan',
      },
      {
        spanId: 'sp-503-2',
        name: 'implementer',
        durationSeconds: 325,
        tokensUsed: 24800,
        detail: 'Writes the code',
      },
    ],
  },
}

const TOOL_CALLS_BY_RUN: AgentActivityFixtureSeed['toolCallsByRun'] = {
  'run-409': {
    runId: 'run-409',
    totalCalls: 47,
    calls: [
      { index: 1, toolName: 'read_file', durationMs: 18 },
      { index: 2, toolName: 'run_command', durationMs: 4100 },
      { index: 3, toolName: 'waitForReviewer', durationMs: 1324000 },
    ],
  },
  'run-410': {
    runId: 'run-410',
    totalCalls: 3,
    calls: [
      { index: 1, toolName: 'read_file', durationMs: 24 },
      { index: 2, toolName: 'edit_file', durationMs: 31 },
      { index: 3, toolName: 'run_command', durationMs: 8200 },
    ],
  },
  'run-411': {
    runId: 'run-411',
    totalCalls: 2,
    calls: [
      { index: 1, toolName: 'read_file', durationMs: 21 },
      { index: 2, toolName: 'run_command', durationMs: 6400 },
    ],
  },
  'run-503': {
    runId: 'run-503',
    totalCalls: 3,
    calls: [
      { index: 1, toolName: 'read_file', durationMs: 19 },
      { index: 2, toolName: 'edit_file', durationMs: 27 },
      { index: 3, toolName: 'run_command', durationMs: 5300 },
    ],
  },
}

const TRANSCRIPTS_BY_RUN: AgentActivityFixtureSeed['transcriptsByRun'] = {
  'run-409': {
    runId: 'run-409',
    messages: [
      {
        agentId: 'code-review',
        role: 'assistant',
        content: 'riviere-project-repository.ts:84 — Reject workflow names starting with a hyphen.',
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
        content: 'Every step writes one line of JSON with its title, its start and its end.',
        createdAt: '2026-11-28T11:16:00.000Z',
      },
      {
        agentId: 'implementer',
        role: 'assistant',
        content: 'The lines go to a file next to the graph. I write the tests for it now.',
        createdAt: '2026-11-28T11:20:00.000Z',
      },
    ],
  },
  'run-411': {
    runId: 'run-411',
    messages: [
      {
        agentId: 'planner',
        role: 'assistant',
        content: 'Write the snapshot after each step, so a stopped workflow can go on later.',
        createdAt: '2026-11-28T11:08:00.000Z',
      },
      {
        agentId: 'implementer',
        role: 'assistant',
        content: 'The snapshot needs a new field. The old checkpoints do not have it.',
        createdAt: '2026-11-28T11:17:00.000Z',
      },
    ],
  },
  'run-503': {
    runId: 'run-503',
    messages: [
      {
        agentId: 'planner',
        role: 'assistant',
        content: 'The comment keeps the words of its passage, so the page finds it after an edit.',
        createdAt: '2026-11-28T10:08:00.000Z',
      },
      {
        agentId: 'implementer',
        role: 'assistant',
        content: 'A comment now keeps its passage. Next I show it beside the document.',
        createdAt: '2026-11-28T10:12:00.000Z',
      },
    ],
  },
}

/** @riviere-role data-access-storage */
export function createCanonicalAgentActivity(): AgentActivityFixtureSeed {
  return {
    spansByRun: SPANS_BY_RUN,
    toolCallsByRun: TOOL_CALLS_BY_RUN,
    transcriptsByRun: TRANSCRIPTS_BY_RUN,
  }
}
