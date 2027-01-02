import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import { afterEach, describe, expect, it } from 'vitest'
import {
  removeSandboxes,
  SandboxDatabase,
  stepSpan,
  toolCallSpan,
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

const OPENED_PULL_REQUEST = {
  'open-pull-request': {
    status: 'success',
    output: { pullRequestNumber: 579, pullRequestUrl: 'https://github.test/pull/579' },
  },
}

async function summaryOf(
  runs: readonly RunSeed[],
  spans: readonly SpanSeed[],
): Promise<ExecutionRunSummary | undefined> {
  const sandbox = new SandboxDatabase()
  sandbox.seed(runs, spans, [])
  const storage = new MastraSqliteTelemetryStorageClient(
    sandbox.client,
    () => true,
    () => '2026-10-26T20:00:00.000Z',
  )
  const [summary] = await storage.listRunSummaries()
  return summary
}

function runningWith(context: Readonly<Record<string, unknown>>): RunSeed {
  return { ...RUN, snapshot: { status: 'running', context } }
}

function reviewCycle(
  cycleNumber: number,
  context: Readonly<Record<string, unknown>>,
  runId: string = RUN.runId,
): RunSeed {
  return {
    ...RUN,
    workflowName: 'review-cycle',
    runId: `${runId}-review-${String(cycleNumber)}`,
    createdAt: `2026-10-26T19:1${String(cycleNumber)}:00.000Z`,
    snapshot: { context },
  }
}

/** A step of 1 minute that starts at the given minute. */
function minuteOf(runId: string, workflowStep: string, minute: number): SpanSeed {
  const at = (each: number): string => `2026-10-26T19:${String(each).padStart(2, '0')}:00.000Z`
  return stepSpan(
    runId,
    `${runId}-${workflowStep}-${String(minute)}`,
    workflowStep,
    at(minute),
    at(minute + 1),
  )
}

const PULL_REQUEST = 'https://github.test/pull/579'

interface FindingSeed {
  readonly commentId: number
  readonly file?: string
  readonly line?: number
  readonly headline?: string
  readonly inThread?: boolean
}

function findingsWith(...findings: readonly FindingSeed[]): Readonly<Record<string, unknown>> {
  return {
    status: 'success',
    output: {
      pullRequestUrl: PULL_REQUEST,
      findings: findings.map((finding) => ({
        reviewer: 'code-review',
        file: null,
        line: null,
        summary: `Problem ${String(finding.commentId)}`,
        inThread: true,
        ...finding,
      })),
    },
  }
}

const SOLVED_2_OF_3 = {
  'collect-feedback': findingsWith(
    { commentId: 1, file: 'src/hash.ts', line: 27, headline: 'The order of the files differs.' },
    { commentId: 2, file: 'src/hash.spec.ts' },
    { commentId: 3, inThread: false },
  ),
  'address-feedback': {
    status: 'success',
    output: {
      resolutions: [
        { commentId: 1, outcome: 'addressed', response: 'The files are sorted first.' },
        { commentId: 2, outcome: 'addressed', response: 'A new test covers it.' },
        { commentId: 3, outcome: 'not-addressed', response: 'The type already covers this.' },
      ],
    },
  },
}

describe('the review rounds in the summary of a run', () => {
  it('are an AI review and a fix for each review cycle', async () => {
    const first = `${RUN.runId}-review-1`
    const second = `${RUN.runId}-review-2`
    const summary = await summaryOf(
      [runningWith({}), reviewCycle(2, {}), reviewCycle(1, SOLVED_2_OF_3)],
      [
        minuteOf(RUN.runId, 'review-cycle', 10),
        minuteOf(first, 'code-review', 10),
        minuteOf(first, 'task-check', 10),
        minuteOf(first, 'collect-feedback', 11),
        minuteOf(first, 'address-feedback', 12),
        minuteOf(second, 'code-review', 13),
      ],
    )

    expect(summary?.steps).toStrictEqual([
      {
        step: 'ai-review',
        label: 'AI review 1',
        durationSeconds: 120,
        findings: 3,
        status: 'completed',
      },
      { step: 'fix', label: 'Fix', durationSeconds: 60, fixed: 2, status: 'completed' },
      { step: 'ai-review', label: 'AI review 2', durationSeconds: 60, status: 'running' },
    ])
  })

  it('are about the checks on GitHub when the cycle has no review', async () => {
    const failedChecks = ['main', 'knip'].map((name) => ({ name, url: '' }))
    const looked = { status: 'success', output: { githubChecks: null, failedChecks } }
    const summary = await summaryOf(
      [
        runningWith({}),
        reviewCycle(4, { input: { cyclesReview: false }, 'wait-for-github-checks': looked }),
      ],
      [minuteOf(`${RUN.runId}-review-4`, 'wait-for-github-checks', 10)],
    )

    expect(summary?.steps.map((step) => [step.label, step.findings])).toStrictEqual([
      ['GitHub checks', 2],
    ])
  })

  it('go on with the later runs on the pull request', async () => {
    const later = (workflowName: string, attempt: number, context: object): RunSeed => ({
      workflowName,
      runId: `pull-request-579-${String(attempt)}`,
      createdAt: `2026-10-26T19:3${String(attempt)}:00.000Z`,
      updatedAt: `2026-10-26T19:3${String(attempt)}:30.000Z`,
      snapshot: { status: attempt === 2 ? 'running' : 'success', context },
    })
    const summary = await summaryOf(
      [
        { ...RUN, snapshot: { status: 'success', context: OPENED_PULL_REQUEST } },
        later('review-pull-request', 1, {
          'publish-review-findings': findingsWith({ commentId: 9 }),
        }),
        later('address-pull-request-feedback', 2, SOLVED_2_OF_3),
        reviewCycle(2, { input: { cyclesReview: false } }, 'pull-request-579-2'),
      ],
      [
        minuteOf('pull-request-579-1', 'code-review', 31),
        minuteOf('pull-request-579-2', 'address-feedback', 32),
        minuteOf('pull-request-579-2', 'report-feedback', 50),
        minuteOf('pull-request-579-2-review-2', 'wait-for-github-checks', 34),
      ],
    )

    expect(summary?.steps.map((step) => [step.label, step.findings, step.fixed])).toStrictEqual([
      ['AI review 1', 1, undefined],
      ['Fix', undefined, 2],
      ['GitHub checks', undefined, undefined],
    ])
  })

  it('contain the verdict of a reviewer before the other reviewers are done', async () => {
    const verdicts = [{ reviewer: 'code-review', status: 'APPROVED', findings: [] }]
    const summary = await summaryOf(
      [
        runningWith({}),
        reviewCycle(1, {
          'code-review': { status: 'success', output: { verdicts } },
          'bug-scanner': { status: 'success', output: { verdicts: [] } },
        }),
      ],
      [],
    )

    expect(summary?.verdicts).toStrictEqual([
      { reviewer: 'code-review', status: 'passed' },
      { reviewer: 'bugs', status: 'waiting' },
    ])
  })
})

describe('the review findings in the summary of a run', () => {
  async function findingsOf(
    context: Readonly<Record<string, unknown>>,
  ): Promise<ExecutionRunSummary['reviewFindings'] | undefined> {
    const summary = await summaryOf([runningWith({}), reviewCycle(1, context)], [])
    return summary?.reviewFindings
  }

  it('say where each problem is and how it was fixed', async () => {
    expect(await findingsOf(SOLVED_2_OF_3)).toStrictEqual([
      {
        foundIn: 'AI review 1',
        reviewer: 'code-review',
        place: 'src/hash.ts:27',
        problem: 'The order of the files differs.',
        status: 'fixed',
        fix: 'The files are sorted first.',
        url: `${PULL_REQUEST}#discussion_r1`,
      },
      {
        foundIn: 'AI review 1',
        reviewer: 'code-review',
        place: 'src/hash.spec.ts',
        problem: 'Problem 2',
        status: 'fixed',
        fix: 'A new test covers it.',
        url: `${PULL_REQUEST}#discussion_r2`,
      },
      {
        foundIn: 'AI review 1',
        reviewer: 'code-review',
        problem: 'Problem 3',
        status: 'not-fixed',
        fix: 'The type already covers this.',
        url: `${PULL_REQUEST}#issuecomment-3`,
      },
    ])
  })

  it('are open until the agents worked on them', async () => {
    const findings = await findingsOf({ 'collect-feedback': findingsWith({ commentId: 1 }) })

    expect(findings?.map(({ status, fix }) => ({ status, fix }))).toStrictEqual([
      { status: 'open', fix: undefined },
    ])
  })

  it('have the words and the decision of the responses that the person approved', async () => {
    const response = { commentId: 1, problem: 'The name is vague.', response: 'I rename it.' }
    const findings = await findingsOf({
      'collect-feedback': findingsWith({ commentId: 1 }, { commentId: 2 }),
      'record-approved-responses': {
        status: 'success',
        output: {
          responses: [
            { ...response, action: 'fix' },
            {
              commentId: 2,
              action: 'reject',
              problem: 'The function is long.',
              response: 'It has one job, so I leave it.',
            },
          ],
        },
      },
    })

    expect(findings?.map(({ problem, status, fix }) => ({ problem, status, fix }))).toStrictEqual([
      { problem: 'The name is vague.', status: 'open', fix: undefined },
      {
        problem: 'The function is long.',
        status: 'not-fixed',
        fix: 'It has one job, so I leave it.',
      },
    ])
  })
})

describe('what a run does now', () => {
  const IMPLEMENTING = stepSpan(RUN.runId, 's1', 'implement', RUN.createdAt, null)

  it('is the newest tool call of its agent', async () => {
    const summary = await summaryOf(
      [runningWith({})],
      [
        IMPLEMENTING,
        toolCallSpan('t1', 'mastra_workspace_execute_command', RUN.updatedAt, null, {
          command: 'pnpm nx test cli',
        }),
      ],
    )

    expect(summary?.activity).toStrictEqual({
      doing: 'Running the tests',
      subject: 'pnpm nx test cli',
    })
  })

  it('is the start of the agent before its first tool call', async () => {
    const summary = await summaryOf([runningWith({})], [IMPLEMENTING])

    expect(summary?.activity).toStrictEqual({ doing: 'Starting the agent' })
  })

  it.each([
    {
      worktreePath: '/Users/me/repo/.factory/worktrees/issue-501',
      worktree: '.factory/worktrees/issue-501',
    },
    { worktreePath: '', worktree: undefined },
  ])('happens in $worktree when $worktreePath was recorded', async (expected) => {
    const { worktreePath } = expected
    const summary = await summaryOf(
      [runningWith({ 'prepare-branch': { status: 'success', output: { worktreePath } } })],
      [IMPLEMENTING],
    )

    expect(summary?.worktree).toBe(expected.worktree)
  })
})
