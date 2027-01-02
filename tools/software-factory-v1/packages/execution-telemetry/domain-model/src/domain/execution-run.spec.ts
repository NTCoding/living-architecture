import type {
  AgentConversation,
  FindingStatus,
} from '@software-factory/execution-telemetry-published-language'
import { describe, expect, it } from 'vitest'
import { ExecutionRun } from './execution-run'
import { RecordedReview } from './recorded-review'
import { RecordedRound } from './recorded-round'
import { RecordedToolCall } from './recorded-tool-call'
import { RecordedWorkflowStep } from './recorded-workflow-step'

const LAST_ACTIVE_AT = '2026-10-26T20:00:00.000Z'

const NEWEST_RUN = { runId: 'issue-501-35', number: 501, hasProcess: true }

const WITHOUT_PROCESS = { newestRun: { ...NEWEST_RUN, hasProcess: false } }

type Recording = Parameters<typeof ExecutionRun.fromRecording>[0]

function endedStep(workflowStepName: string, minutes = 1): RecordedWorkflowStep {
  return RecordedWorkflowStep.fromRecording({
    workflowStepName,
    startedAt: '2026-10-26T19:00:00.000Z',
    endedAt: new Date(Date.UTC(2026, 9, 26, 19, minutes)).toISOString(),
    runLastActiveAt: LAST_ACTIVE_AT,
  })
}

function openStep(
  workflowStepName: string,
  startedAt = '2026-10-26T19:50:00.000Z',
): RecordedWorkflowStep {
  return RecordedWorkflowStep.fromRecording({
    workflowStepName,
    startedAt,
    endedAt: null,
    runLastActiveAt: LAST_ACTIVE_AT,
  })
}

function roundWith(
  recording: Partial<Parameters<typeof RecordedRound.fromRecording>[0]>,
): RecordedRound {
  return RecordedRound.fromRecording({
    startsWith: 'ai-review',
    steps: [endedStep('code-review')],
    reviews: [],
    findings: undefined,
    failedChecks: undefined,
    fixed: undefined,
    ...recording,
  })
}

function findingOf(
  status: FindingStatus,
  comment = 1,
): NonNullable<Parameters<typeof RecordedRound.fromRecording>[0]['findings']>[number] {
  return {
    reviewer: 'code-review',
    problem: 'The name is vague.',
    status,
    url: `https://github.test/pull/579#discussion_r${String(comment)}`,
  }
}

function conversationWith(changes: Partial<AgentConversation>): AgentConversation {
  return {
    kind: 'problem',
    title: 'The port is taken',
    raisedBy: 'implementer',
    context: 'Port 4321 is in use.',
    request: 'Can I use port 4322?',
    needs: 'A yes or another port.',
    messages: [],
    resolved: false,
    ...changes,
  }
}

function runWith(recording: Partial<Recording>): ExecutionRun {
  return ExecutionRun.fromRecording({
    runId: 'issue-501-35',
    issueNumber: 501,
    status: 'running',
    updatedAt: LAST_ACTIVE_AT,
    newestRun: NEWEST_RUN,
    buildSteps: [endedStep('load-issue')],
    rounds: [],
    laterRounds: [],
    changesRequestedBy: [],
    conversations: [],
    ...recording,
  })
}

describe('ExecutionRun', () => {
  describe('status', () => {
    it('is queued while a later run has no steps', () => {
      const summary = runWith({
        buildSteps: [endedStep('implement'), endedStep('mark-ready-for-human')],
        rounds: [roundWith({})],
        laterRounds: [roundWith({ startsWith: 'comments', steps: [] })],
      }).toSummary()

      expect(summary).toMatchObject({ status: 'queued', boardColumn: 'ai-review' })
      expect(summary).not.toHaveProperty('activity')
    })

    it('is queued while a running run has no steps', () => {
      expect(runWith({ buildSteps: [] }).status()).toBe('queued')
    })

    it.each(['running', 'suspended', 'completed', 'failed'] as const)(
      'is %s when that was recorded',
      (status) => {
        expect(runWith({ status }).status()).toBe(status)
      },
    )

    it('is suspended when the process of a running run is gone', () => {
      expect(runWith(WITHOUT_PROCESS).status()).toBe('suspended')
    })

    it.each(['completed', 'failed'] as const)('stays %s without a process', (status) => {
      expect(runWith({ status, ...WITHOUT_PROCESS }).status()).toBe(status)
    })
  })

  describe('boardColumn', () => {
    it.each([
      { workflowStepNames: [], rounds: [], column: 'queued' },
      { workflowStepNames: ['unknown-step'], rounds: [], column: 'queued' },
      { workflowStepNames: ['load-issue'], rounds: [], column: 'implementing' },
      { workflowStepNames: ['implement'], rounds: [roundWith({})], column: 'ai-review' },
      {
        workflowStepNames: ['mark-ready-for-human'],
        rounds: [roundWith({})],
        column: 'human-review',
      },
    ])(
      'is $column after the steps $workflowStepNames and $rounds.length rounds',
      ({ workflowStepNames, rounds, column }) => {
        const buildSteps = workflowStepNames.map((name) => endedStep(name))

        expect(runWith({ buildSteps, rounds }).boardColumn()).toBe(column)
      },
    )

    it.each([
      { status: 'running', column: 'ai-review' },
      { status: 'suspended', column: 'ai-review' },
      { status: 'completed', column: 'human-review' },
    ] as const)(
      'is $column when later work on the pull request is $status',
      ({ status, column }) => {
        const run = runWith({
          status,
          buildSteps: [endedStep('mark-ready-for-human')],
          laterRounds: [roundWith({})],
        })

        expect(run.boardColumn()).toBe(column)
      },
    )
  })

  describe('verdicts', () => {
    const reviews = [
      { workflowStepName: 'code-review', result: 'APPROVED' },
      { workflowStepName: 'wait-for-coderabbit', result: 'reviewed' },
    ].map((review) => RecordedReview.fromRecording(review))

    it.each([
      { status: 'completed', changesRequestedBy: ['coderabbit'], codeRabbit: 'findings' },
      { status: 'completed', changesRequestedBy: ['octocat'], codeRabbit: 'passed' },
      { status: 'running', changesRequestedBy: ['coderabbit'], codeRabbit: 'passed' },
    ] as const)(
      'has $codeRabbit for CodeRabbit in a $status run when $changesRequestedBy asked for changes',
      ({ status, changesRequestedBy, codeRabbit }) => {
        const run = runWith({ status, changesRequestedBy, rounds: [roundWith({ reviews })] })

        expect(run.verdicts().map((verdict) => verdict.status)).toStrictEqual([
          'passed',
          codeRabbit,
        ])
      },
    )
  })

  describe('reviewFindings', () => {
    it('has the findings of every round with the review that they are from', () => {
      const run = runWith({
        rounds: [roundWith({ findings: [findingOf('fixed')] })],
        laterRounds: [roundWith({ findings: [findingOf('open', 2)] })],
      })

      expect(
        run.toSummary().reviewFindings.map(({ foundIn, status }) => ({ foundIn, status })),
      ).toStrictEqual([
        { foundIn: 'AI review 1', status: 'fixed' },
        { foundIn: 'AI review 2', status: 'open' },
      ])
    })

    it('has a finding once when a later round works on it again', () => {
      const run = runWith({
        rounds: [
          roundWith({ findings: [findingOf('not-fixed')] }),
          roundWith({ findings: [findingOf('fixed')] }),
        ],
      })

      expect(run.toSummary().reviewFindings.map(({ status }) => status)).toStrictEqual(['fixed'])
    })
  })

  describe('steps', () => {
    it('has every stage, every review and every fix in their order', () => {
      const steps = [endedStep('code-review'), endedStep('address-feedback')]
      const run = runWith({
        status: 'completed',
        buildSteps: ['load-issue', 'draft-plan', 'open-pull-request', 'mark-ready-for-human'].map(
          (name) => endedStep(name),
        ),
        rounds: [
          roundWith({ steps, findings: [findingOf('open')], fixed: 1 }),
          roundWith({ startsWith: 'github-checks', findings: [] }),
          roundWith({ findings: [] }),
        ],
      })

      expect(run.steps().map((step) => `${step.step}: ${step.label}`)).toStrictEqual([
        'setup: Setup',
        'plan: Plan',
        'implement: Implement',
        'ai-review: AI review 1',
        'fix: Fix',
        'github-checks: GitHub checks',
        'ai-review: AI review 2',
        'human-review: Your review',
      ])
    })

    it('counts on with the reviews of a later run on the pull request', () => {
      const run = runWith({
        buildSteps: [endedStep('mark-ready-for-human')],
        rounds: [roundWith({})],
        laterRounds: [roundWith({})],
      })

      expect(run.steps().map((step) => step.label)).toStrictEqual(['AI review 1', 'AI review 2'])
    })

    it('measures the workflow steps of 1 stage together', () => {
      const run = runWith({ buildSteps: [endedStep('load-issue', 1), openStep('prepare-branch')] })

      expect(run.steps()).toStrictEqual([
        { step: 'setup', label: 'Setup', durationSeconds: 660, status: 'running' },
      ])
    })

    it('leaves out the time of a step that was cut off', () => {
      const run = runWith({
        buildSteps: [
          openStep('implement', '2026-10-26T18:00:00.000Z'),
          endedStep('push-branch', 2),
        ],
      })

      expect(run.steps().map((step) => step.durationSeconds)).toStrictEqual([120])
    })

    it.each(['running', 'suspended', 'completed', 'failed'] as const)(
      'gives the newest stage the status %s of the run',
      (status) => {
        const run = runWith({
          status,
          buildSteps: [endedStep('load-issue'), endedStep('implement')],
        })

        expect(run.steps().map((step) => `${step.step}: ${step.status}`)).toStrictEqual([
          'setup: completed',
          `implement: ${status}`,
        ])
      },
    )
  })

  describe('verdicts', () => {
    it('has the verdicts of the newest round with a review', () => {
      const reviews = [
        RecordedReview.fromRecording({ workflowStepName: 'code-review', result: 'APPROVED' }),
      ]
      const run = runWith({
        rounds: [roundWith({ reviews }), roundWith({ startsWith: 'github-checks' })],
      })

      expect(run.verdicts()).toStrictEqual([{ reviewer: 'code-review', status: 'passed' }])
    })

    it('has none before the first review', () => {
      expect(runWith({}).verdicts()).toStrictEqual([])
    })
  })

  describe('toSummary', () => {
    it('contains only what was recorded', () => {
      const run = runWith({
        status: 'completed',
        buildSteps: [endedStep('load-issue', 1), endedStep('implement', 10)],
      })

      expect(run.toSummary()).toStrictEqual({
        runId: 'issue-501-35',
        issueNumber: 501,
        status: 'completed',
        boardColumn: 'implementing',
        totalDurationSeconds: 660,
        conversations: [],
        reviewFindings: [],
        steps: run.steps(),
        verdicts: [],
        updatedAt: LAST_ACTIVE_AT,
      })
    })

    it('contains everything that was recorded about the run as a whole', () => {
      const recorded = {
        waitsFor: { kind: 'question', replies: ['answer'], number: 501, runId: 'issue-501-35' },
        settings: { model: 'a/b', observerModel: 'c/d', thinking: 'low' },
        planApproval: 'needed',
        worktree: '/repo/.factory/worktrees/issue-501-35',
        githubChecks: {
          status: 'failed',
          failed: [{ name: 'main', url: 'https://github.test/checks/main' }],
        },
      } as const
      const pullRequest = { number: 579, url: 'https://github.com/o/r/pull/579' }

      expect(runWith({ status: 'suspended', ...recorded, pullRequest }).toSummary()).toMatchObject({
        ...recorded,
        prNumber: 579,
        prUrl: pullRequest.url,
      })
    })

    it.each([
      { recording: { failureReason: 'No access.' }, reason: 'No access.' },
      { recording: {}, reason: 'The agents failed without a reason.' },
    ] as const)('contains the failure reason "$reason"', ({ recording, reason }) => {
      expect(runWith({ status: 'failed', ...recording }).toSummary().failureReason).toBe(reason)
    })

    it('contains no failure reason while the run has not failed', () => {
      expect(
        runWith({ failureReason: 'An earlier review failed.' }).toSummary(),
      ).not.toHaveProperty('failureReason')
    })

    it('has the unresolved conversations first and then the newest resolved one', () => {
      const run = runWith({
        conversations: [
          conversationWith({ title: 'Old', resolved: true }),
          conversationWith({ title: 'Newer', resolved: true }),
          conversationWith({ title: 'Open', number: 1 }),
          conversationWith({ title: 'Also open', number: 2 }),
        ],
      })

      expect(run.toSummary().conversations.map((each) => each.title)).toStrictEqual([
        'Open',
        'Also open',
        'Newer',
        'Old',
      ])
    })

    it('asks the person to continue a run whose process is gone', () => {
      const newestRun = { runId: 'pull-request-579-2', number: 579, hasProcess: false }
      const summary = runWith({ newestRun }).toSummary()

      expect(summary.waitsFor).toStrictEqual({
        kind: 'stopped',
        replies: ['continue'],
        number: 579,
        runId: 'pull-request-579-2',
      })
      expect(summary.conversations).toMatchObject([
        {
          title: 'The agents stopped before they finished',
          raisedBy: 'factory',
          resolved: false,
          number: 1,
        },
      ])
    })
  })

  describe('activity', () => {
    const NEWEST_TOOL_CALL = RecordedToolCall.fromRecording({
      toolName: 'grep',
      startedAt: '2026-10-26T19:55:00.000Z',
      endedAt: null,
      subject: 'parseQuery',
    })

    it('is what the newest step of the build does', () => {
      const run = runWith({
        buildSteps: [endedStep('load-issue'), openStep('implement')],
        newestToolCall: NEWEST_TOOL_CALL,
      })

      expect(run.toSummary().activity).toStrictEqual({
        doing: 'Searching the code',
        subject: 'parseQuery',
      })
    })

    it('is what the newest step of the newest round does', () => {
      const run = runWith({ rounds: [roundWith({ steps: [openStep('wait-for-github-checks')] })] })

      expect(run.toSummary().activity).toStrictEqual({ doing: 'Waiting for the checks on GitHub' })
    })

    it.each([{ status: 'suspended' }, { status: 'completed' }, { buildSteps: [] }] as const)(
      'is missing when nothing works: %j',
      (recording) => {
        expect(runWith(recording).toSummary()).not.toHaveProperty('activity')
      },
    )
  })
})
