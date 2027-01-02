import { describe, expect, it } from 'vitest'
import { RecordedToolCall } from './recorded-tool-call'
import { RecordedWorkflowStep } from './recorded-workflow-step'

type Recording = Parameters<typeof RecordedWorkflowStep.fromRecording>[0]

const STARTED_AT = '2026-10-26T19:00:00.000Z'
const LAST_ACTIVE_AT = '2026-10-26T19:05:00.000Z'

function stepWith(recording: Partial<Recording>): RecordedWorkflowStep {
  return RecordedWorkflowStep.fromRecording({
    workflowStepName: 'implement',
    startedAt: STARTED_AT,
    endedAt: null,
    runLastActiveAt: LAST_ACTIVE_AT,
    ...recording,
  })
}

function toolCallAt(startedAt: string): RecordedToolCall {
  return RecordedToolCall.fromRecording({
    toolName: 'grep',
    startedAt,
    endedAt: null,
    subject: 'parseQuery',
  })
}

describe('RecordedWorkflowStep', () => {
  it('lasts until the run was last active while it has no end', () => {
    expect(stepWith({}).period()).toStrictEqual({ startedAt: STARTED_AT, endedAt: LAST_ACTIVE_AT })
  })

  it('lasts until its end', () => {
    const endedAt = '2026-10-26T19:03:00.000Z'

    expect(stepWith({ endedAt }).period()).toStrictEqual({ startedAt: STARTED_AT, endedAt })
  })

  it.each([
    { names: ['draft-plan', 'implement'], isOneOf: true },
    { names: ['draft-plan'], isOneOf: false },
  ])('is one of $names: $isOneOf', ({ names, isOneOf }) => {
    expect(stepWith({}).isOneOf(names)).toBe(isOneOf)
  })

  describe('followedBy', () => {
    it.each([
      { step: 'implement', later: 'push-branch', endedAt: STARTED_AT },
      { step: 'code-review', later: 'code-review', endedAt: STARTED_AT },
      { step: 'code-review', later: 'collect-verdicts', endedAt: STARTED_AT },
      { step: 'push-branch', later: 'code-review', endedAt: STARTED_AT },
      { step: 'code-review', later: 'task-check', endedAt: LAST_ACTIVE_AT },
    ])(
      'ends the open step $step at $endedAt when $later started later',
      ({ step, later, endedAt }) => {
        const followed = stepWith({ workflowStepName: step }).followedBy([
          stepWith({ workflowStepName: later }),
        ])

        expect(followed.period().endedAt).toBe(endedAt)
      },
    )

    it('keeps an end that was recorded', () => {
      const endedAt = '2026-10-26T19:03:00.000Z'
      const followed = stepWith({ endedAt }).followedBy([
        stepWith({ workflowStepName: 'push-branch' }),
      ])

      expect(followed.period().endedAt).toBe(endedAt)
    })
  })

  describe('activity', () => {
    it('is the work of the factory in a step without an agent', () => {
      const step = stepWith({ workflowStepName: 'install-dependencies' })

      expect(step.activity(toolCallAt(LAST_ACTIVE_AT))).toStrictEqual({
        doing: 'Installing the packages',
      })
    })

    it('is the newest tool call of the agent', () => {
      expect(stepWith({}).activity(toolCallAt(LAST_ACTIVE_AT))).toStrictEqual({
        doing: 'Searching the code',
        subject: 'parseQuery',
      })
    })

    it.each([undefined, toolCallAt('2026-10-26T18:59:00.000Z')])(
      'is the start of the agent before its first tool call',
      (toolCall) => {
        expect(stepWith({}).activity(toolCall)).toStrictEqual({ doing: 'Starting the agent' })
      },
    )
  })
})
