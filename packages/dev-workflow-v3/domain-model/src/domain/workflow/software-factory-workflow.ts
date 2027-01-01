import { WorkflowPlan } from './workflow-plan'

const WITH_THE_OTHER_REVIEWS = 'reviews'
const REPLIES_AT_ONCE = 4

const REVIEWS = [
  { id: 'architecture-review', group: WITH_THE_OTHER_REVIEWS, chosen: true },
  { id: 'code-review', group: WITH_THE_OTHER_REVIEWS, chosen: true },
  { id: 'bug-scanner', group: WITH_THE_OTHER_REVIEWS, chosen: true },
  { id: 'task-check', group: WITH_THE_OTHER_REVIEWS, chosen: true },
  { id: 'collect-verdicts' },
  { id: 'publish-review-findings' },
]

/** From the open feedback on a pull request to a pushed fix with a reply in every thread. */
const FEEDBACK = [
  { id: 'collect-feedback' },
  { id: 'plan-responses' },
  { id: 'wait-for-responses-approval' },
  { id: 'record-approved-responses' },
  { id: 'address-feedback' },
  { id: 'push-branch' },
  { id: 'plan-review-replies' },
  { id: 'reply-to-review-comment', atOnce: REPLIES_AT_ONCE },
  { id: 'close-review-replies' },
]

/** @riviere-role value-object */
export class SoftwareFactoryWorkflow {
  declare private readonly brand: 'SoftwareFactoryWorkflow'

  private constructor(
    private readonly implementation: WorkflowPlan,
    private readonly review: WorkflowPlan,
    private readonly singleReview: WorkflowPlan,
    private readonly singleFeedback: WorkflowPlan,
  ) {}

  static singleton(): SoftwareFactoryWorkflow {
    return new SoftwareFactoryWorkflow(
      WorkflowPlan.parse({
        id: 'start-implementation',
        steps: [
          { id: 'load-issue' },
          { id: 'prepare-branch' },
          { id: 'install-dependencies' },
          { id: 'draft-plan' },
          { id: 'publish-plan' },
          { id: 'wait-for-plan-approval' },
          { id: 'implement' },
          { id: 'push-branch' },
          { id: 'draft-pull-request' },
          { id: 'open-pull-request' },
          { id: 'open-review-cycle' },
          { id: 'review-cycle', looped: true },
          { id: 'mark-ready-for-human' },
        ],
      }),
      WorkflowPlan.parse({
        id: 'review-cycle',
        steps: [
          ...REVIEWS,
          { id: 'wait-for-coderabbit' },
          { id: 'wait-for-github-checks' },
          ...FEEDBACK,
        ],
      }),
      WorkflowPlan.parse({
        id: 'review-pull-request',
        steps: [{ id: 'open-pull-request-review' }, ...REVIEWS, { id: 'report-review' }],
      }),
      WorkflowPlan.parse({
        id: 'address-pull-request-feedback',
        steps: [
          { id: 'open-pull-request-branch' },
          ...FEEDBACK,
          { id: 'review-cycle', looped: true },
          { id: 'report-feedback' },
        ],
      }),
    )
  }

  startImplementation(): WorkflowPlan {
    return this.implementation
  }

  reviewCycle(): WorkflowPlan {
    return this.review
  }

  /** The reviews of a pull request that no run of the factory opened. */
  reviewPullRequest(): WorkflowPlan {
    return this.singleReview
  }

  /** The feedback on a pull request that no run of the factory opened. */
  addressPullRequestFeedback(): WorkflowPlan {
    return this.singleFeedback
  }
}
