import { describe, expect, it } from 'vitest'
import { ExecutionRun } from './execution-run'
import { RecordedWorkflowStep } from './recorded-workflow-step'

const RUN_LAST_ACTIVE_AT = '2026-10-26T20:00:00.000Z'

function endedStep(workflowStepName: string, minutes: number): RecordedWorkflowStep {
  return RecordedWorkflowStep.fromRecording({
    workflowStepName,
    startedAt: '2026-10-26T19:00:00.000Z',
    endedAt: new Date(Date.UTC(2026, 9, 26, 19, minutes)).toISOString(),
    runLastActiveAt: RUN_LAST_ACTIVE_AT,
    failed: false,
  })
}

function openStep(workflowStepName: string): RecordedWorkflowStep {
  return RecordedWorkflowStep.fromRecording({
    workflowStepName,
    startedAt: '2026-10-26T19:50:00.000Z',
    endedAt: null,
    runLastActiveAt: RUN_LAST_ACTIVE_AT,
    failed: false,
  })
}

function failedStep(workflowStepName: string): RecordedWorkflowStep {
  return RecordedWorkflowStep.fromRecording({
    workflowStepName,
    startedAt: '2026-10-26T19:00:00.000Z',
    endedAt: '2026-10-26T19:01:00.000Z',
    runLastActiveAt: RUN_LAST_ACTIVE_AT,
    failed: true,
  })
}

function runWith(recordedSteps: readonly RecordedWorkflowStep[], ended = false): ExecutionRun {
  return ExecutionRun.fromRecording({
    runId: 'issue-501-35',
    issueNumber: 501,
    ended,
    updatedAt: RUN_LAST_ACTIVE_AT,
    recordedSteps,
  })
}

describe('ExecutionRun', () => {
  describe('status', () => {
    it('is queued before a step was recorded', () => {
      expect(runWith([]).status()).toBe('queued')
    })

    it('is running while the run has not ended', () => {
      expect(runWith([endedStep('implement', 3)]).status()).toBe('running')
    })

    it('is completed when the run has ended', () => {
      expect(runWith([endedStep('implement', 3)], true).status()).toBe('completed')
    })

    it('is failed when 1 step of an ended run failed', () => {
      expect(runWith([endedStep('load-issue', 1), failedStep('implement')], true).status()).toBe(
        'failed',
      )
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
        const run = runWith(workflowStepNames.map((name) => endedStep(name, 1)))

        expect(run.boardColumn()).toBe(column)
      },
    )
  })

  describe('steps', () => {
    it('labels the 6 execution steps in pipeline order', () => {
      const run = runWith([
        endedStep('mark-ready-for-human', 1),
        endedStep('code-review', 1),
        endedStep('open-pull-request', 1),
        endedStep('implement', 1),
        endedStep('draft-plan', 1),
        endedStep('load-issue', 1),
      ])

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
      const run = runWith([endedStep('load-issue', 1), endedStep('prepare-branch', 2)])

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
      const run = runWith([endedStep('load-issue', 1), openStep('prepare-branch')])

      expect(run.steps().map((step) => step.status)).toStrictEqual(['running'])
    })

    it('leaves out a workflow step that belongs to no execution step', () => {
      expect(runWith([endedStep('unknown-step', 1)]).steps()).toStrictEqual([])
    })
  })

  describe('verdicts', () => {
    it('has 1 verdict for each reviewer whose review step was recorded', () => {
      const run = runWith([
        openStep('wait-for-coderabbit'),
        endedStep('code-review', 1),
        endedStep('architecture-review', 1),
      ])

      expect(
        run.verdicts().map((verdict) => `${verdict.reviewer}: ${verdict.status}`),
      ).toStrictEqual(['arch: passed', 'code-review: passed', 'coderabbit: waiting'])
    })

    it('uses the first recorded review step of a reviewer', () => {
      const run = runWith([openStep('code-review'), endedStep('code-review', 1)])

      expect(run.verdicts().map((verdict) => verdict.status)).toStrictEqual(['waiting'])
    })
  })

  describe('toSummary', () => {
    it('contains the total duration of all execution steps', () => {
      const run = runWith([endedStep('load-issue', 1), endedStep('implement', 10)], true)

      expect(run.toSummary()).toStrictEqual({
        runId: 'issue-501-35',
        issueNumber: 501,
        status: 'completed',
        boardColumn: 'implementing',
        totalDurationSeconds: 660,
        hasAnomaly: false,
        steps: run.steps(),
        verdicts: [],
        updatedAt: RUN_LAST_ACTIVE_AT,
      })
    })
  })
})
