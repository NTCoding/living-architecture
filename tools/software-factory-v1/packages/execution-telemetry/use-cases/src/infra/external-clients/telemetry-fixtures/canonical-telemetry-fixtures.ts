import type {
  ExecutionRunSummary,
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'

/** @riviere-role external-client-model */
export interface TelemetryFixtureSeed {
  readonly runs: readonly ExecutionRunSummary[]
  readonly spansByRun: Readonly<Record<string, RunSpansAndTokens>>
  readonly toolCallsByRun: Readonly<Record<string, RunToolCalls>>
  readonly transcriptsByRun: Readonly<Record<string, RunTranscripts>>
}

/** @riviere-role external-client-service */
export function createCanonicalTelemetryFixtures(): TelemetryFixtureSeed {
  const runs: readonly ExecutionRunSummary[] = [
    {
      runId: 'run-409',
      issueNumber: 409,
      epicSlug: 'riviere-extraction-workflows-v1',
      title: 'Load a named workflow as RiviereProject',
      status: 'running',
      boardColumn: 'ai-review',
      prNumber: 431,
      prUrl: 'https://github.com/NTCoding/living-architecture/pull/431',
      issueUrl: 'https://github.com/NTCoding/living-architecture/issues/409',
      totalDurationSeconds: 2622,
      hasAnomaly: true,
      anomalySummary: 'AI Review 30m 12s (CodeRabbit 22m wait)',
      steps: [
        {
          step: 'setup',
          label: 'Setup',
          durationSeconds: 60,
          isAnomaly: false,
          status: 'completed',
        },
        {
          step: 'plan',
          label: 'Plan',
          durationSeconds: 120,
          isAnomaly: false,
          status: 'completed',
        },
        {
          step: 'implement',
          label: 'Implement 9m 40s',
          durationSeconds: 580,
          isAnomaly: false,
          status: 'completed',
        },
        {
          step: 'create-pr',
          label: 'PR',
          durationSeconds: 50,
          isAnomaly: false,
          status: 'completed',
        },
        {
          step: 'ai-review',
          label: 'AI Review · Cycle 2 · 30m 12s',
          durationSeconds: 1812,
          isAnomaly: true,
          status: 'anomaly',
        },
        {
          step: 'human-review',
          label: 'Human',
          durationSeconds: 0,
          isAnomaly: false,
          status: 'pending',
        },
      ],
      verdicts: [
        { reviewer: 'arch', status: 'passed' },
        { reviewer: 'code-review', status: 'findings', detail: '1 finding' },
        { reviewer: 'bugs', status: 'passed' },
        { reviewer: 'coderabbit', status: 'waiting', detail: '22m wait' },
      ],
      updatedAt: '2026-11-28T11:30:00.000Z',
    },
    {
      runId: 'run-411',
      issueNumber: 411,
      epicSlug: 'riviere-extraction-workflows-v1',
      title: 'Persist workflow snapshot checkpoints',
      status: 'suspended',
      boardColumn: 'implementing',
      issueUrl: 'https://github.com/NTCoding/living-architecture/issues/411',
      totalDurationSeconds: 740,
      hasAnomaly: false,
      suspendedReason: 'Awaiting operator decision on snapshot schema migration.',
      steps: [
        {
          step: 'setup',
          label: 'Setup',
          durationSeconds: 55,
          isAnomaly: false,
          status: 'completed',
        },
        {
          step: 'plan',
          label: 'Plan',
          durationSeconds: 115,
          isAnomaly: false,
          status: 'completed',
        },
        {
          step: 'implement',
          label: 'Suspended 9m 30s',
          durationSeconds: 570,
          isAnomaly: false,
          status: 'suspended',
        },
      ],
      verdicts: [
        { reviewer: 'arch', status: 'pending' },
        { reviewer: 'code-review', status: 'pending' },
        { reviewer: 'bugs', status: 'pending' },
        { reviewer: 'coderabbit', status: 'pending' },
      ],
      updatedAt: '2026-11-28T11:18:00.000Z',
    },
    {
      runId: 'run-410',
      issueNumber: 410,
      epicSlug: 'riviere-extraction-workflows-v1',
      title: 'Emit structured run logs',
      status: 'running',
      boardColumn: 'implementing',
      issueUrl: 'https://github.com/NTCoding/living-architecture/issues/410',
      totalDurationSeconds: 480,
      hasAnomaly: false,
      steps: [
        {
          step: 'setup',
          label: 'Setup',
          durationSeconds: 45,
          isAnomaly: false,
          status: 'completed',
        },
        { step: 'plan', label: 'Plan', durationSeconds: 95, isAnomaly: false, status: 'completed' },
        {
          step: 'implement',
          label: 'Implement 5m 40s',
          durationSeconds: 340,
          isAnomaly: false,
          status: 'running',
        },
      ],
      verdicts: [
        { reviewer: 'arch', status: 'pending' },
        { reviewer: 'code-review', status: 'pending' },
        { reviewer: 'bugs', status: 'pending' },
        { reviewer: 'coderabbit', status: 'pending' },
      ],
      updatedAt: '2026-11-28T11:22:00.000Z',
    },
    {
      runId: 'run-407',
      issueNumber: 407,
      epicSlug: 'riviere-extraction-workflows-v1',
      title: 'Retire old aggregate',
      status: 'completed',
      boardColumn: 'human-review',
      prNumber: 429,
      prUrl: 'https://github.com/NTCoding/living-architecture/pull/429',
      issueUrl: 'https://github.com/NTCoding/living-architecture/issues/407',
      totalDurationSeconds: 860,
      hasAnomaly: false,
      steps: [
        {
          step: 'setup',
          label: 'Setup',
          durationSeconds: 50,
          isAnomaly: false,
          status: 'completed',
        },
        {
          step: 'plan',
          label: 'Plan',
          durationSeconds: 110,
          isAnomaly: false,
          status: 'completed',
        },
        {
          step: 'implement',
          label: 'Implement 7m 10s',
          durationSeconds: 430,
          isAnomaly: false,
          status: 'completed',
        },
        {
          step: 'create-pr',
          label: 'PR',
          durationSeconds: 40,
          isAnomaly: false,
          status: 'completed',
        },
        {
          step: 'ai-review',
          label: 'AI Review 3m 50s',
          durationSeconds: 230,
          isAnomaly: false,
          status: 'completed',
        },
        {
          step: 'human-review',
          label: 'Human',
          durationSeconds: 0,
          isAnomaly: false,
          status: 'running',
        },
      ],
      verdicts: [
        { reviewer: 'arch', status: 'passed' },
        { reviewer: 'code-review', status: 'passed' },
        { reviewer: 'bugs', status: 'passed' },
        { reviewer: 'coderabbit', status: 'passed' },
      ],
      updatedAt: '2026-11-28T10:50:00.000Z',
    },
    {
      runId: 'run-412',
      issueNumber: 412,
      epicSlug: 'riviere-extraction-workflows-v1',
      title: 'Reject invalid workflows',
      status: 'queued',
      boardColumn: 'queued',
      issueUrl: 'https://github.com/NTCoding/living-architecture/issues/412',
      totalDurationSeconds: 0,
      hasAnomaly: false,
      steps: [],
      verdicts: [],
      updatedAt: '2026-11-28T11:25:00.000Z',
    },
    {
      runId: 'run-503',
      issueNumber: 503,
      epicSlug: 'software-factory-ux',
      title: 'Hybrid Markdown canvas + inline agent thread margin',
      status: 'running',
      boardColumn: 'implementing',
      issueUrl: 'https://github.com/NTCoding/living-architecture/issues/503',
      totalDurationSeconds: 480,
      hasAnomaly: false,
      steps: [
        {
          step: 'setup',
          label: 'Setup',
          durationSeconds: 45,
          isAnomaly: false,
          status: 'completed',
        },
        { step: 'plan', label: 'Plan', durationSeconds: 95, isAnomaly: false, status: 'completed' },
        {
          step: 'implement',
          label: 'Implement 5m 40s',
          durationSeconds: 340,
          isAnomaly: false,
          status: 'running',
        },
      ],
      verdicts: [],
      updatedAt: '2026-11-28T10:14:00.000Z',
    },
  ]

  const spansByRun: Readonly<Record<string, RunSpansAndTokens>> = {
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
    'run-411': {
      runId: 'run-411',
      totalTokens: 19400,
      spans: [
        {
          spanId: 'sp-411-1',
          name: 'implementer.checkpoint-design',
          durationSeconds: 570,
          tokensUsed: 19400,
          detail: 'Suspended awaiting schema decision',
        },
      ],
    },
  }

  const toolCallsByRun: Readonly<Record<string, RunToolCalls>> = {
    'run-409': {
      runId: 'run-409',
      totalCalls: 47,
      calls: [
        {
          index: 1,
          toolName: 'read_file',
          target: 'riviere-project-repository.ts',
          durationMs: 18,
          outcome: 'ok',
        },
        {
          index: 2,
          toolName: 'run_command',
          target: 'pnpm nx test',
          durationMs: 4100,
          outcome: '42 passed',
        },
        {
          index: 3,
          toolName: 'waitForReviewer',
          target: 'poll x 44',
          durationMs: 1324000,
          outcome: 'backoff 30s',
        },
      ],
    },
  }

  const transcriptsByRun: Readonly<Record<string, RunTranscripts>> = {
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
  }

  return { runs, spansByRun, toolCallsByRun, transcriptsByRun }
}
