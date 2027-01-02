import { describe, expect, it } from 'vitest'
import { SoftwareFactoryWorkflow } from './software-factory-workflow'
import type { WorkflowPlan } from './workflow-plan'

const workflow = SoftwareFactoryWorkflow.singleton()

const FEEDBACK_STEPS = [
  'collect-feedback',
  'plan-responses',
  'wait-for-responses-approval',
  'record-approved-responses',
  'address-feedback',
  'push-branch',
  'plan-review-replies',
  'reply-to-review-comment',
  'close-review-replies',
]

function stepIdsOf(plan: WorkflowPlan): readonly string[] {
  return plan.steps().map((step) => step.id())
}

describe('SoftwareFactoryWorkflow', () => {
  it('runs thirteen steps to reach a pull request ready for a person', () => {
    expect(workflow.startImplementation().id()).toBe('start-implementation')
    expect(workflow.startImplementation().steps()).toHaveLength(13)
  })

  it('loops over the review cycle once the pull request is open', () => {
    const steps = workflow
      .startImplementation()
      .steps()
      .map((step) => step.id())

    expect(workflow.startImplementation().loopedStep()?.id()).toBe('review-cycle')
    expect(steps.indexOf('review-cycle')).toBeGreaterThan(steps.indexOf('open-review-cycle'))
    expect(steps.indexOf('review-cycle')).toBeLessThan(steps.indexOf('mark-ready-for-human'))
  })

  it('is a workflow of its own for each review cycle', () => {
    expect(workflow.reviewCycle().id()).toBe('review-cycle')
  })

  it('does not loop inside a review cycle', () => {
    expect(workflow.reviewCycle().loopedStep()).toBeUndefined()
  })

  it('goes from the reviews to closed threads in one review cycle', () => {
    expect(stepIdsOf(workflow.reviewCycle())).toStrictEqual([
      'architecture-review',
      'code-review',
      'bug-scanner',
      'task-check',
      'collect-verdicts',
      'publish-review-findings',
      'wait-for-coderabbit',
      'wait-for-github-checks',
      ...FEEDBACK_STEPS,
    ])
  })

  it('reviews any pull request without the feedback steps', () => {
    expect(stepIdsOf(workflow.reviewPullRequest())).toStrictEqual([
      'open-pull-request-review',
      'architecture-review',
      'code-review',
      'bug-scanner',
      'task-check',
      'collect-verdicts',
      'publish-review-findings',
      'report-review',
    ])
  })

  it('addresses the feedback on any pull request without the reviews', () => {
    expect(stepIdsOf(workflow.addressPullRequestFeedback())).toStrictEqual([
      'open-pull-request-branch',
      ...FEEDBACK_STEPS,
      'review-cycle',
      'report-feedback',
    ])
  })

  it('loops over the review cycle until the addressed feedback passes its checks', () => {
    expect(workflow.addressPullRequestFeedback().loopedStep()?.id()).toBe('review-cycle')
  })

  it('takes the reviews in one turn, each only when it is chosen', () => {
    const [reviews] = workflow.reviewCycle().stages()

    expect(reviews?.kind).toBe('together')
    expect(
      reviews?.kind === 'together' ? reviews.steps.map((step) => step.id()) : [],
    ).toStrictEqual(['architecture-review', 'code-review', 'bug-scanner', 'task-check'])
    expect(
      reviews?.kind === 'together' ? reviews.steps.every((step) => step.isChosen()) : false,
    ).toBe(true)
  })

  it('replies to review comments a few at a time', () => {
    const reply = workflow
      .reviewCycle()
      .steps()
      .find((step) => step.id() === 'reply-to-review-comment')

    expect(reply?.atOnce()).toBe(4)
  })
})
