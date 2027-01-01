import { describe, expect, it } from 'vitest'
import { RecordedWorkflowStep } from './recorded-workflow-step'

const RECORDING = {
  workflowStepName: 'implement',
  startedAt: '2026-10-26T19:00:00.000Z',
  endedAt: '2026-10-26T19:03:00.000Z',
  runLastActiveAt: '2026-10-26T19:05:00.000Z',
} as const

describe('RecordedWorkflowStep', () => {
  it.each([
    { workflowStepName: 'load-issue', executionStep: 'setup' },
    { workflowStepName: 'draft-plan', executionStep: 'plan' },
    { workflowStepName: 'wait-for-plan-approval', executionStep: 'plan' },
    { workflowStepName: 'push-branch', executionStep: 'implement' },
    { workflowStepName: 'open-pull-request', executionStep: 'create-pr' },
    { workflowStepName: 'review-cycle', executionStep: 'ai-review' },
    { workflowStepName: 'address-pull-request-feedback', executionStep: 'ai-review' },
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

  it('was cut off when another step follows it and it has no end', () => {
    const step = RecordedWorkflowStep.fromRecording({ ...RECORDING, endedAt: null })

    expect(step.followedByAnotherStep().durationSeconds()).toBe(0)
  })

  it('keeps its time when another step follows it and it has an end', () => {
    const step = RecordedWorkflowStep.fromRecording(RECORDING)

    expect(step.followedByAnotherStep().durationSeconds()).toBe(180)
  })

  it('has ended when an end was recorded', () => {
    expect(RecordedWorkflowStep.fromRecording(RECORDING).hasEnded()).toBe(true)
  })

  it('has not ended when no end was recorded', () => {
    expect(RecordedWorkflowStep.fromRecording({ ...RECORDING, endedAt: null }).hasEnded()).toBe(
      false,
    )
  })
})
