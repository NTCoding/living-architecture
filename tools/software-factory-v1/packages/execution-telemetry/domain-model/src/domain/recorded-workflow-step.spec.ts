import { describe, expect, it } from 'vitest'
import { RecordedWorkflowStep } from './recorded-workflow-step'

const RECORDING = {
  workflowStepName: 'implement',
  startedAt: '2026-10-26T19:00:00.000Z',
  endedAt: '2026-10-26T19:03:00.000Z',
  runLastActiveAt: '2026-10-26T19:05:00.000Z',
  failed: false,
} as const

describe('RecordedWorkflowStep', () => {
  it.each([
    { workflowStepName: 'load-issue', executionStep: 'setup' },
    { workflowStepName: 'draft-plan', executionStep: 'plan' },
    { workflowStepName: 'push-branch', executionStep: 'implement' },
    { workflowStepName: 'open-pull-request', executionStep: 'create-pr' },
    { workflowStepName: 'review-cycle', executionStep: 'ai-review' },
    { workflowStepName: 'mark-ready-for-human', executionStep: 'human-review' },
  ] as const)(
    'counts the workflow step $workflowStepName as part of $executionStep',
    ({ workflowStepName, executionStep }) => {
      const step = RecordedWorkflowStep.fromRecording({ ...RECORDING, workflowStepName })

      expect(step.isPartOf(executionStep)).toBe(true)
    },
  )

  it('is not part of another execution step', () => {
    expect(RecordedWorkflowStep.fromRecording(RECORDING).isPartOf('plan')).toBe(false)
  })

  it('lasts from its start until its end', () => {
    expect(RecordedWorkflowStep.fromRecording(RECORDING).durationSeconds()).toBe(180)
  })

  it('lasts until the run was last active when it has not ended', () => {
    const step = RecordedWorkflowStep.fromRecording({ ...RECORDING, endedAt: null })

    expect(step.durationSeconds()).toBe(300)
  })

  it('has ended when an end was recorded', () => {
    expect(RecordedWorkflowStep.fromRecording(RECORDING).hasEnded()).toBe(true)
  })

  it('has not ended when no end was recorded', () => {
    expect(RecordedWorkflowStep.fromRecording({ ...RECORDING, endedAt: null }).hasEnded()).toBe(
      false,
    )
  })

  it('has failed when a failure was recorded', () => {
    expect(RecordedWorkflowStep.fromRecording({ ...RECORDING, failed: true }).hasFailed()).toBe(
      true,
    )
  })

  it.each([
    { workflowStepName: 'architecture-review', reviewer: 'arch' },
    { workflowStepName: 'code-review', reviewer: 'code-review' },
    { workflowStepName: 'bug-scanner', reviewer: 'bugs' },
    { workflowStepName: 'wait-for-coderabbit', reviewer: 'coderabbit' },
  ] as const)(
    'passes $reviewer when the workflow step $workflowStepName has ended',
    ({ workflowStepName, reviewer }) => {
      const step = RecordedWorkflowStep.fromRecording({ ...RECORDING, workflowStepName })

      expect(step.verdictOf(reviewer)).toStrictEqual({
        reviewer,
        status: 'passed',
        detail: 'review step completed, findings not recorded',
      })
    },
  )

  it('waits for the reviewer when the review step has not ended', () => {
    const step = RecordedWorkflowStep.fromRecording({
      ...RECORDING,
      workflowStepName: 'code-review',
      endedAt: null,
    })

    expect(step.verdictOf('code-review')).toStrictEqual({
      reviewer: 'code-review',
      status: 'waiting',
      detail: 'review step in progress',
    })
  })

  it('has no verdict of a reviewer who works in another step', () => {
    expect(RecordedWorkflowStep.fromRecording(RECORDING).verdictOf('arch')).toBeUndefined()
  })
})
