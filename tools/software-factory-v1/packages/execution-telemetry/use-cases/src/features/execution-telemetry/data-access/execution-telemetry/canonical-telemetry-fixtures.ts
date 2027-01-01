import type {
  ExecutionRunSummary,
  ExecutionStepName,
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
  StepTiming,
} from '@software-factory/execution-telemetry-published-language'
import { canonicalAgentActivity } from './canonical-agent-activity'
import { canonicalAgentConversations } from './canonical-agent-conversations'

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

const EXTRACTION_WORKFLOWS = 'riviere-extraction-workflows-v1'
const ISSUES_URL = 'https://github.com/NTCoding/living-architecture/issues'
const PULL_REQUESTS_URL = 'https://github.com/NTCoding/living-architecture/pull'

function stepOf(
  step: ExecutionStepName,
  label: string,
  durationSeconds: number,
  details: Partial<StepTiming> = {},
): StepTiming {
  return { step, label, durationSeconds, status: 'completed', ...details }
}

function ticketOf(
  issueNumber: number,
  ticket: Pick<ExecutionRunSummary, 'title' | 'status' | 'boardColumn' | 'steps' | 'updatedAt'> &
    Partial<ExecutionRunSummary>,
): ExecutionRunSummary {
  return {
    runId: `run-${String(issueNumber)}`,
    issueNumber,
    settings: DEMO_SETTINGS,
    epicSlug: EXTRACTION_WORKFLOWS,
    issueUrl: `${ISSUES_URL}/${String(issueNumber)}`,
    totalDurationSeconds: ticket.steps.reduce((total, step) => total + step.durationSeconds, 0),
    conversations: [],
    verdicts: [],
    ...ticket,
  }
}

/** @riviere-role data-access-storage */
export function createCanonicalTelemetryFixtures(): TelemetryFixtureSeed {
  const runs: readonly ExecutionRunSummary[] = [
    ticketOf(409, {
      title: 'Load a named workflow as RiviereProject',
      status: 'running',
      boardColumn: 'ai-review',
      prNumber: 431,
      prUrl: `${PULL_REQUESTS_URL}/431`,
      activity: {
        doing: 'Reading a file',
        subject: 'apps/cli/src/features/workflow/entrypoint/run/run.ts',
      },
      worktree: '.factory/worktrees/issue-409-load-a-named-workflow',
      steps: [
        stepOf('setup', 'Setup', 60),
        stepOf('plan', 'Plan', 120),
        stepOf('implement', 'Implement', 860),
        stepOf('ai-review', 'AI review 1', 263, { findings: 3 }),
        stepOf('fix', 'Fix', 211, { fixed: 3 }),
        stepOf('ai-review', 'AI review 2', 184, { status: 'running' }),
      ],
      verdicts: [
        { reviewer: 'arch', status: 'passed' },
        { reviewer: 'code-review', status: 'waiting' },
        { reviewer: 'bugs', status: 'passed' },
        { reviewer: 'task-check', status: 'waiting' },
      ],
      updatedAt: '2026-11-28T11:30:00.000Z',
    }),
    ticketOf(411, {
      title: 'Persist workflow snapshot checkpoints',
      status: 'suspended',
      boardColumn: 'implementing',
      waitsFor: {
        kind: 'question',
        replies: ['answer'],
        number: 411,
        runId: 'run-411',
        version: '7c2f4b1d',
      },
      conversations: canonicalAgentConversations(),
      worktree: '.factory/worktrees/issue-411-persist-workflow-snapshots',
      steps: [
        stepOf('setup', 'Setup', 55),
        stepOf('plan', 'Plan', 115),
        stepOf('implement', 'Implement', 570, { status: 'suspended' }),
      ],
      updatedAt: '2026-11-28T11:18:00.000Z',
    }),
    ticketOf(410, {
      title: 'Emit structured run logs',
      status: 'running',
      boardColumn: 'implementing',
      activity: { doing: 'Running the tests', subject: 'pnpm nx test riviere-cli' },
      worktree: '.factory/worktrees/issue-410-emit-structured-run-logs',
      steps: [
        stepOf('setup', 'Setup', 45),
        stepOf('plan', 'Plan', 95),
        stepOf('implement', 'Implement', 340, { status: 'running' }),
      ],
      updatedAt: '2026-11-28T11:22:00.000Z',
    }),
    ticketOf(407, {
      title: 'Retire old aggregate',
      status: 'completed',
      boardColumn: 'human-review',
      prNumber: 429,
      prUrl: `${PULL_REQUESTS_URL}/429`,
      worktree: '.factory/worktrees/issue-407-retire-old-aggregate',
      steps: [
        stepOf('setup', 'Setup', 50),
        stepOf('plan', 'Plan', 110),
        stepOf('implement', 'Implement', 470),
        stepOf('ai-review', 'AI review 1', 263, { findings: 3 }),
        stepOf('fix', 'Fix', 211, { fixed: 3 }),
        stepOf('ai-review', 'AI review 2', 257, { findings: 1 }),
        stepOf('fix', 'Fix', 108, { fixed: 1 }),
        stepOf('ai-review', 'AI review 3', 232, { findings: 0 }),
        stepOf('human-review', 'Your review', 3),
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
    }),
    ticketOf(412, {
      title: 'Reject invalid workflows',
      status: 'queued',
      boardColumn: 'queued',
      steps: [],
      updatedAt: '2026-11-28T11:25:00.000Z',
    }),
    ticketOf(503, {
      title: 'Hybrid Markdown canvas + inline agent thread margin',
      epicSlug: 'software-factory-ux',
      status: 'running',
      boardColumn: 'implementing',
      activity: {
        doing: 'Editing a file',
        subject: 'apps/web/src/features/epic-workspace/markdown-canvas.tsx',
      },
      worktree: '.factory/worktrees/issue-503-hybrid-markdown-canvas',
      steps: [
        stepOf('setup', 'Setup', 45),
        stepOf('plan', 'Plan', 95),
        stepOf('implement', 'Implement', 340, { status: 'running' }),
      ],
      updatedAt: '2026-11-28T10:14:00.000Z',
    }),
  ]

  return { runs, ...canonicalAgentActivity() }
}
