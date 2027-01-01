import { describe, expect, it } from 'vitest'
import { RecordedReview } from './recorded-review'
import { RecordedRound } from './recorded-round'
import { RecordedWorkflowStep } from './recorded-workflow-step'

type Recording = Parameters<typeof RecordedRound.fromRecording>[0]

function stepAt(
  workflowStepName: string,
  fromMinute: number,
  toMinute: number | null,
): RecordedWorkflowStep {
  return RecordedWorkflowStep.fromRecording({
    workflowStepName,
    startedAt: new Date(Date.UTC(2026, 9, 26, 19, fromMinute)).toISOString(),
    endedAt: toMinute === null ? null : new Date(Date.UTC(2026, 9, 26, 19, toMinute)).toISOString(),
    runLastActiveAt: '2026-10-26T20:00:00.000Z',
  })
}

const REVIEW = [
  stepAt('architecture-review', 0, 2),
  stepAt('code-review', 0, 4),
  stepAt('collect-feedback', 4, 5),
]
const FIX = [stepAt('plan-responses', 5, 6), stepAt('address-feedback', 6, 9)]

function roundWith(recording: Partial<Recording>): RecordedRound {
  return RecordedRound.fromRecording({
    startsWith: 'ai-review',
    steps: [...REVIEW, ...FIX],
    reviews: [],
    findings: 3,
    failedChecks: undefined,
    fixed: 2,
    ...recording,
  })
}

describe('RecordedRound', () => {
  describe('stops', () => {
    it('has an AI review with its findings and a fix with what it solved', () => {
      expect(roundWith({}).stops(2)).toStrictEqual([
        { step: 'ai-review', label: 'AI review 2', durationSeconds: 300, findings: 3 },
        { step: 'fix', label: 'Fix', durationSeconds: 240, fixed: 2 },
      ])
    })

    it('has no fix when it found nothing', () => {
      const stops = roundWith({ findings: 0, fixed: 0 }).stops(1)

      expect(stops.map((stop) => stop.step)).toStrictEqual(['ai-review'])
    })

    it('has no numbers until it knows them', () => {
      const round = roundWith({ steps: REVIEW, findings: undefined, fixed: undefined })

      expect(round.stops(1)).toStrictEqual([
        { step: 'ai-review', label: 'AI review 1', durationSeconds: 300 },
      ])
    })

    it('is about the checks on GitHub when no agent reviews', () => {
      const round = roundWith({
        startsWith: 'github-checks',
        findings: 1,
        failedChecks: 3,
        fixed: 1,
      })

      expect(round.stops(1)).toStrictEqual([
        { step: 'github-checks', label: 'GitHub checks', durationSeconds: 300, findings: 3 },
        { step: 'fix', label: 'Fix', durationSeconds: 240, fixed: 1 },
      ])
    })

    it('has only a fix when the agents start with the comments', () => {
      const round = roundWith({
        startsWith: 'comments',
        steps: [stepAt('collect-feedback', 0, 1), ...FIX],
      })

      expect(round.stops(1)).toStrictEqual([
        { step: 'fix', label: 'Fix', durationSeconds: 300, fixed: 2 },
      ])
    })

    it('has no stops before its first step', () => {
      expect(roundWith({ steps: [] }).stops(1)).toStrictEqual([])
    })
  })

  describe('followedByAnotherRound', () => {
    it('leaves out the time of a step that was cut off', () => {
      const round = roundWith({
        steps: [stepAt('code-review', 0, null)],
        findings: undefined,
        fixed: undefined,
      })

      expect(round.followedByAnotherRound().stops(1)).toStrictEqual([
        { step: 'ai-review', label: 'AI review 1', durationSeconds: 0 },
      ])
    })
  })

  describe('verdicts', () => {
    it('has 1 verdict for each reviewer that a review was recorded for', () => {
      const round = roundWith({
        reviews: [
          RecordedReview.fromRecording({
            workflowStepName: 'wait-for-coderabbit',
            result: undefined,
          }),
          RecordedReview.fromRecording({ workflowStepName: 'code-review', result: 'APPROVED' }),
        ],
      })

      expect(
        round.verdicts().map((verdict) => `${verdict.reviewer}: ${verdict.status}`),
      ).toStrictEqual(['code-review: passed', 'coderabbit: waiting'])
    })
  })

  it.each([
    { startsWith: 'ai-review', hasReview: true },
    { startsWith: 'github-checks', hasReview: false },
    { startsWith: 'comments', hasReview: false },
  ] as const)('has a review when it starts with $startsWith: $hasReview', (expected) => {
    expect(roundWith({ startsWith: expected.startsWith }).hasReview()).toBe(expected.hasReview)
  })

  it('knows its newest step', () => {
    expect(roundWith({}).newestStep()?.isOneOf(['address-feedback'])).toBe(true)
  })
})
