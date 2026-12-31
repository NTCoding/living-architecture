import {
  IssueOrPullRequestNumber,
  Reviewers,
  RunHistory,
} from '@living-architecture/dev-workflow-v3-domain-model'
import type { FollowRunInput, FollowRunResult } from './follow-run'

/** @riviere-role command-use-case-input */
export interface StartRunInput {
  readonly workflow:
    | 'start-implementation'
    | 'review-pull-request'
    | 'address-pull-request-feedback'
  /** The number of the issue to implement or of the pull request to work on, as typed. */
  readonly number: string
  readonly model: string
  readonly observerModel: string
  readonly thinking: string
  /** The reviewers to run, or undefined for all of them. */
  readonly reviewers: readonly string[] | undefined
  /** Whether a person approves the plan and the responses to feedback. */
  readonly approvals: boolean
  readonly interactive: boolean
}

/**
 * Starts a new attempt at an issue or a pull request and follows it.
 *
 * @riviere-role command-use-case
 */
export class StartRun {
  constructor(
    private readonly listRunIds: () => Promise<readonly string[]>,
    private readonly followRun: (input: FollowRunInput) => Promise<FollowRunResult>,
    private readonly worktreesDirectory: string,
  ) {}

  async execute(input: StartRunInput): Promise<FollowRunResult> {
    const number = IssueOrPullRequestNumber.parse(input.number).value()
    const runId = RunHistory.fromIds(await this.listRunIds()).nextAttempt(
      input.workflow === 'start-implementation' ? 'issue' : 'pull-request',
      number,
    )
    const reviewers =
      input.reviewers === undefined ? Reviewers.singleton() : Reviewers.parse(input.reviewers)
    return await this.followRun({
      workflow: input.workflow,
      runId: runId.value(),
      observerModel: input.observerModel,
      interactive: input.interactive,
      begin: {
        kind: 'start',
        input: {
          ...(input.workflow === 'start-implementation'
            ? { issueNumber: number, attempt: runId.attempt() }
            : {
                pullRequestNumber: number,
                runId: runId.value(),
                subject: runId.subject(),
              }),
          model: input.model,
          observerModel: input.observerModel,
          thinking: input.thinking,
          reviewers: reviewers.all().map((reviewer) => reviewer.name()),
          approvals: input.approvals,
          worktreesDirectory: this.worktreesDirectory,
        },
      },
    })
  }
}
