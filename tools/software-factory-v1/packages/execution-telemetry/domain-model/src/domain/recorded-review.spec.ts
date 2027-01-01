import { describe, expect, it } from 'vitest'
import { RecordedReview } from './recorded-review'

describe('RecordedReview', () => {
  it.each([
    { workflowStepName: 'architecture-review', reviewer: 'arch' },
    { workflowStepName: 'code-review', reviewer: 'code-review' },
    { workflowStepName: 'bug-scanner', reviewer: 'bugs' },
    { workflowStepName: 'task-check', reviewer: 'task-check' },
    { workflowStepName: 'wait-for-coderabbit', reviewer: 'coderabbit' },
  ] as const)(
    'is the review of $reviewer when the workflow step is $workflowStepName',
    ({ workflowStepName, reviewer }) => {
      const review = RecordedReview.fromRecording({ workflowStepName, result: 'APPROVED' })

      expect(review.verdictOf(reviewer)).toStrictEqual({ reviewer, status: 'passed' })
    },
  )

  it.each([
    { result: undefined, verdict: { status: 'waiting' } },
    { result: 'OPEN_FEEDBACK', verdict: { status: 'findings' } },
    { result: 'RATE_LIMITED', verdict: { status: 'pending', detail: 'rate limited' } },
    { result: 'reviewed', verdict: { status: 'passed', detail: 'reviewed' } },
    { result: 'rate-limited', verdict: { status: 'pending', detail: 'rate limited' } },
    { result: 'not-reviewed', verdict: { status: 'pending', detail: 'not reviewed' } },
    { result: 'UNFINISHED', verdict: { status: 'pending', detail: 'did not finish' } },
    { result: 'SOMETHING_NEW', verdict: { status: 'pending', detail: 'SOMETHING_NEW' } },
  ])(
    'turns the recorded result $result into the verdict $verdict.status',
    ({ result, verdict }) => {
      const review = RecordedReview.fromRecording({ workflowStepName: 'code-review', result })

      expect(review.verdictOf('code-review')).toStrictEqual({ reviewer: 'code-review', ...verdict })
    },
  )

  it('has the reason when the reviewer did not finish', () => {
    const review = RecordedReview.fromRecording({
      workflowStepName: 'bug-scanner',
      result: 'UNFINISHED',
      reasonItStopped: 'The model is overloaded.',
    })

    expect(review.verdictOf('bugs')).toStrictEqual({
      reviewer: 'bugs',
      status: 'pending',
      detail: 'did not finish: The model is overloaded.',
    })
  })

  it('has no verdict of another reviewer', () => {
    const review = RecordedReview.fromRecording({
      workflowStepName: 'code-review',
      result: 'APPROVED',
    })

    expect(review.verdictOf('arch')).toBeUndefined()
  })
})
