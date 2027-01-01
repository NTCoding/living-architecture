import { describe, expect, it } from 'vitest'
import { ExecutionRun } from './execution-run'
import { RecordedReview } from './recorded-review'
import { RecordedWorkflowStep } from './recorded-workflow-step'

const LAST_ACTIVE_AT = '2026-10-26T20:00:00.000Z'

const NEWEST_RUN = { runId: 'issue-501-35', number: 501, hasProcess: true }

type Recording = Parameters<typeof ExecutionRun.fromRecording>[0]

function endedStep(workflowStepName: string, minutes = 1): RecordedWorkflowStep {
  return RecordedWorkflowStep.fromRecording({
    workflowStepName,
    startedAt: '2026-10-26T19:00:00.000Z',
    endedAt: new Date(Date.UTC(2026, 9, 26, 19, minutes)).toISOString(),
    runLastActiveAt: LAST_ACTIVE_AT,
  })
}

function openStep(workflowStepName: string): RecordedWorkflowStep {
  return RecordedWorkflowStep.fromRecording({
    workflowStepName,
    startedAt: '2026-10-26T19:50:00.000Z',
    endedAt: null,
    runLastActiveAt: LAST_ACTIVE_AT,
  })
}

function runWith(recording: Partial<Recording>): ExecutionRun {
  return ExecutionRun.fromRecording({
    runId: 'issue-501-35',
    issueNumber: 501,
    status: 'running',
    updatedAt: LAST_ACTIVE_AT,
    newestRun: NEWEST_RUN,
    recordedSteps: [endedStep('load-issue')],
    reviews: [],
    ...recording,
  })
}

describe('ExecutionRun', () => {
  describe('status', () => {
    it('is queued while a running run has no steps', () => {
      expect(runWith({ recordedSteps: [] }).status()).toBe('queued')
    })

    it.each(['running', 'suspended', 'completed', 'failed'] as const)(
      'is %s when that was recorded',
      (status) => {
        expect(runWith({ status }).status()).toBe(status)
      },
    )

    it('is suspended when the process of a running run is gone', () => {
      expect(runWith({ newestRun: { ...NEWEST_RUN, hasProcess: false } }).status()).toBe(
        'suspended',
      )
    })

    it.each(['completed', 'failed'] as const)('stays %s without a process', (status) => {
      const run = runWith({ status, newestRun: { ...NEWEST_RUN, hasProcess: false } })

      expect(run.status()).toBe(status)
    })
  })

  describe('boardColumn', () => {
    it.each([
      { workflowStepNames: [], column: 'queued' },
      { workflowStepNames: ['unknown-step'], column: 'queued' },
      { workflowStepNames: ['load-issue'], column: 'implementing' },
      { workflowStepNames: ['implement', 'review-cycle'], column: 'ai-review' },
      { workflowStepNames: ['review-cycle', 'mark-ready-for-human'], column: 'human-review' },
    ])(
      'is $column after the workflow steps $workflowStepNames',
      ({ workflowStepNames, column }) => {
        const run = runWith({ recordedSteps: workflowStepNames.map((name) => endedStep(name)) })

        expect(run.boardColumn()).toBe(column)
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
          recordedSteps: [
            endedStep('mark-ready-for-human'),
            endedStep('address-pull-request-feedback'),
          ],
        })

        expect(run.boardColumn()).toBe(column)
      },
    )
  })

  describe('steps', () => {
    it('labels the 6 execution steps in pipeline order', () => {
      const run = runWith({
        recordedSteps: [
          endedStep('mark-ready-for-human'),
          endedStep('review-cycle'),
          endedStep('open-pull-request'),
          endedStep('implement'),
          endedStep('draft-plan'),
          endedStep('load-issue'),
        ],
      })

      expect(run.steps().map((step) => `${step.step}: ${step.label}`)).toStrictEqual([
        'setup: Setup',
        'plan: Plan',
        'implement: Implement',
        'create-pr: PR',
        'ai-review: AI Review',
        'human-review: Human',
      ])
    })

    it('adds up the durations of the workflow steps of 1 execution step', () => {
      const run = runWith({
        recordedSteps: [endedStep('load-issue', 1), endedStep('prepare-branch', 2)],
      })

      expect(run.steps()).toStrictEqual([
        {
          step: 'setup',
          label: 'Setup',
          durationSeconds: 180,
          isAnomaly: false,
          status: 'completed',
        },
      ])
    })

    it('is running while 1 of its workflow steps has not ended', () => {
      const run = runWith({ recordedSteps: [endedStep('load-issue'), openStep('prepare-branch')] })

      expect(run.steps().map((step) => step.status)).toStrictEqual(['running'])
    })

    it('fails the step in which the run failed', () => {
      const run = runWith({
        status: 'failed',
        recordedSteps: [endedStep('load-issue'), endedStep('implement')],
      })

      expect(run.steps().map((step) => `${step.step}: ${step.status}`)).toStrictEqual([
        'setup: completed',
        'implement: failed',
      ])
    })

    it('suspends only the newest execution step of a suspended run', () => {
      const run = runWith({
        status: 'suspended',
        recordedSteps: [endedStep('load-issue'), endedStep('wait-for-plan-approval')],
      })

      expect(run.steps().map((step) => `${step.step}: ${step.status}`)).toStrictEqual([
        'setup: completed',
        'plan: suspended',
      ])
    })

    it('leaves out a workflow step that belongs to no execution step', () => {
      expect(runWith({ recordedSteps: [endedStep('unknown-step')] }).steps()).toStrictEqual([])
    })
  })

  describe('verdicts', () => {
    it('has 1 verdict for each reviewer that a review was recorded for', () => {
      const run = runWith({
        reviews: [
          RecordedReview.fromRecording({
            workflowStepName: 'wait-for-coderabbit',
            result: undefined,
          }),
          RecordedReview.fromRecording({ workflowStepName: 'code-review', result: 'APPROVED' }),
        ],
      })

      expect(
        run.verdicts().map((verdict) => `${verdict.reviewer}: ${verdict.status}`),
      ).toStrictEqual(['code-review: passed', 'coderabbit: waiting'])
    })
  })

  describe('toSummary', () => {
    it('contains the checks on GitHub once the run looked at them', () => {
      const githubChecks = {
        status: 'failed',
        failed: [{ name: 'main', url: 'https://github.test/checks/main' }],
      } as const

      expect(runWith({ githubChecks }).toSummary().githubChecks).toStrictEqual(githubChecks)
    })

    it('contains the total duration of all execution steps', () => {
      const run = runWith({
        status: 'completed',
        recordedSteps: [endedStep('load-issue', 1), endedStep('implement', 10)],
      })

      expect(run.toSummary()).toStrictEqual({
        runId: 'issue-501-35',
        issueNumber: 501,
        status: 'completed',
        boardColumn: 'implementing',
        totalDurationSeconds: 660,
        hasAnomaly: false,
        steps: run.steps(),
        verdicts: [],
        updatedAt: LAST_ACTIVE_AT,
      })
    })

    it('contains what the run waits for, its settings and its pull request', () => {
      const waitsFor = {
        kind: 'question',
        text: 'Which port?',
        replies: ['answer'],
        number: 501,
        runId: 'issue-501-35',
      } as const
      const settings = { model: 'a/b', observerModel: 'c/d', thinking: 'low' } as const
      const pullRequest = { number: 579, url: 'https://github.com/o/r/pull/579' }

      expect(
        runWith({ status: 'suspended', waitsFor, settings, pullRequest }).toSummary(),
      ).toMatchObject({ waitsFor, settings, prNumber: 579, prUrl: pullRequest.url })
    })

    it.each([
      { recording: { failureReason: 'No access.' }, reason: 'No access.' },
      { recording: {}, reason: 'The run failed without a reason.' },
    ] as const)('contains the failure reason "$reason"', ({ recording, reason }) => {
      expect(runWith({ status: 'failed', ...recording }).toSummary().failureReason).toBe(reason)
    })

    it('waits for the person to continue a run whose process is gone', () => {
      const newestRun = { runId: 'pull-request-579-2', number: 579, hasProcess: false }

      expect(runWith({ newestRun }).toSummary()).toMatchObject({
        status: 'suspended',
        waitsFor: {
          kind: 'stopped',
          replies: ['continue'],
          number: 579,
          runId: 'pull-request-579-2',
        },
      })
    })

    it('contains no failure reason while the run has not failed', () => {
      expect(
        runWith({ failureReason: 'An earlier review failed.' }).toSummary(),
      ).not.toHaveProperty('failureReason')
    })
  })
})
