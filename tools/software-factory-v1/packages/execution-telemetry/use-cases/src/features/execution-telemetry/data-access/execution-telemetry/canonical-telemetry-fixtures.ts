import type {
  ExecutionRunSummary,
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'
import { canonicalAgentActivity } from './canonical-agent-activity'

/** @riviere-role data-access-model */
export interface TelemetryFixtureSeed {
  readonly runs: readonly ExecutionRunSummary[]
  readonly spansByRun: Readonly<Record<string, RunSpansAndTokens>>
  readonly toolCallsByRun: Readonly<Record<string, RunToolCalls>>
  readonly transcriptsByRun: Readonly<Record<string, RunTranscripts>>
}

const DEMO_SETTINGS = {
  model: 'opencode-go/deepseek-v4.1-flash',
  observerModel: 'opencode-go/deepseek-v4.1-flash',
  thinking: 'medium',
} as const

const SNAPSHOT_QUESTION = `Do the snapshots that already exist have to stay readable?

A workflow saves a snapshot after each stage, so that it can continue after a failure. I am adding the name of the stage and the version of the configuration to that file. Snapshots that exist already don't have those 2 fields, so the new code can't read them.

- **Throw the old snapshots away**: A workflow that is halfway starts again from the first stage.
- **Convert them when they're read**: Nothing starts again. It needs about 60 more lines, which can go after one release.

The agent recommends: Throw them away. This feature isn't released yet, so only test snapshots exist.`

/** @riviere-role data-access-storage */
export function createCanonicalTelemetryFixtures(): TelemetryFixtureSeed {
  const runs: readonly ExecutionRunSummary[] = [
    {
      runId: 'run-409',
      issueNumber: 409,
      settings: DEMO_SETTINGS,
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
        { reviewer: 'task-check', status: 'passed' },
        { reviewer: 'coderabbit', status: 'waiting', detail: '22m wait' },
      ],
      updatedAt: '2026-11-28T11:30:00.000Z',
    },
    {
      runId: 'run-411',
      issueNumber: 411,
      settings: DEMO_SETTINGS,
      epicSlug: 'riviere-extraction-workflows-v1',
      title: 'Persist workflow snapshot checkpoints',
      status: 'suspended',
      boardColumn: 'implementing',
      issueUrl: 'https://github.com/NTCoding/living-architecture/issues/411',
      totalDurationSeconds: 740,
      hasAnomaly: false,
      waitsFor: {
        kind: 'question',
        text: SNAPSHOT_QUESTION,
        replies: ['answer'],
        number: 411,
        runId: 'run-411',
      },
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
          label: 'Implement 9m 30s',
          durationSeconds: 570,
          isAnomaly: false,
          status: 'suspended',
        },
      ],
      verdicts: [],
      updatedAt: '2026-11-28T11:18:00.000Z',
    },
    {
      runId: 'run-410',
      issueNumber: 410,
      settings: DEMO_SETTINGS,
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
      verdicts: [],
      updatedAt: '2026-11-28T11:22:00.000Z',
    },
    {
      runId: 'run-407',
      issueNumber: 407,
      settings: DEMO_SETTINGS,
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
        { reviewer: 'task-check', status: 'passed' },
        { reviewer: 'coderabbit', status: 'passed' },
      ],
      githubChecks: { status: 'passed', failed: [] },
      updatedAt: '2026-11-28T10:50:00.000Z',
    },
    {
      runId: 'run-412',
      issueNumber: 412,
      settings: DEMO_SETTINGS,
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
      settings: DEMO_SETTINGS,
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

  return { runs, ...canonicalAgentActivity() }
}
