import {
  IssueOrPullRequestNumber,
  ModelIdentifier,
  Reviewers,
  RunHistory,
  ThinkingLevel,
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
  /** The moments at which the run stops until a person approves what comes next. */
  readonly approvals: { readonly plan: boolean; readonly fixes: boolean }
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
    /** Rejects when another command already works on the number. */
    private readonly workAlone: <Result>(
      number: number,
      work: () => Promise<Result>,
    ) => Promise<Result>,
  ) {}

  async execute(input: StartRunInput): Promise<FollowRunResult> {
    const number = IssueOrPullRequestNumber.parse(input.number).value()
    return await this.workAlone(number, async () => await this.start(number, input))
  }

  private async start(number: number, input: StartRunInput): Promise<FollowRunResult> {
    const runId = RunHistory.fromIds(await this.listRunIds()).nextAttempt(
      input.workflow === 'start-implementation' ? 'issue' : 'pull-request',
      number,
    )
    const reviewers =
      input.reviewers === undefined ? Reviewers.singleton() : Reviewers.parse(input.reviewers)
    const observerModel = ModelIdentifier.parse(input.observerModel).value()
    return await this.followRun({
      workflow: input.workflow,
      runId: runId.value(),
      observerModel,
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
          model: ModelIdentifier.parse(input.model).value(),
          observerModel,
          thinking: ThinkingLevel.parse(input.thinking).value(),
          reviewers: reviewers.all().map((reviewer) => reviewer.name()),
          planApproval: input.approvals.plan,
          fixApproval: input.approvals.fixes,
          worktreesDirectory: this.worktreesDirectory,
        },
      },
    })
  }
}
