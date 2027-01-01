import {
  CheckFailure,
  CommentMarker,
  PullRequestFeedback,
} from '@living-architecture/dev-workflow-v3-domain-model'
import type { CommentOnPullRequest } from '@living-architecture/dev-workflow-v3-domain-model/domain/ports/comment-on-pull-request'

/** @riviere-role command-use-case-input */
export interface PublishFailedChecksInput {
  readonly pullRequestNumber: number
  readonly commitSha: string
  readonly cycleNumber: number
  readonly failed: readonly { readonly name: string; readonly url: string }[]
}

/** @riviere-role command-use-case-result */
export interface PublishFailedChecksResult {
  readonly commentId: number
  /** What a person sees in a list. */
  readonly headline: string
  /** What an agent needs to find the cause of every failure. */
  readonly summary: string
}

type Collaborators = {
  /** The log of a check, or an empty text when GitHub has none. */
  readonly readLog: (request: {
    readonly commitSha: string
    readonly check: { readonly name: string; readonly url: string }
  }) => Promise<string>
  readonly commentOnPullRequest: CommentOnPullRequest
  readonly readConversation: (pullRequestNumber: number) => Promise<unknown>
}

/**
 * Names the failed checks once on the pull request and reads why they failed. The logs stay out of
 * the comment, because everybody can read them on GitHub.
 *
 * @riviere-role command-use-case
 */
export class PublishFailedChecks {
  constructor(private readonly collaborators: Collaborators) {}

  async execute(input: PublishFailedChecksInput): Promise<PublishFailedChecksResult> {
    const { failed, commitSha } = input
    const failures = await Promise.all(
      failed.map(async (check) =>
        CheckFailure.parse({
          ...check,
          log: await this.collaborators.readLog({ commitSha, check }),
        }).text(),
      ),
    )
    return {
      commentId: await this.publish(input),
      headline: `Failed checks on GitHub: ${failed.map(({ name }) => name).join(', ')}`,
      summary: failures.join('\n\n'),
    }
  }

  private async publish(input: PublishFailedChecksInput): Promise<number> {
    const { pullRequestNumber, commitSha, failed } = input
    const body = CommentMarker.fromResponse(input.cycleNumber, 'answer').before(
      [
        `These checks failed on GitHub for the commit ${commitSha}:`,
        '',
        ...failed.map(({ name, url }) => `- [${name}](${url})`),
      ].join('\n'),
    )
    const before = PullRequestFeedback.parse(
      await this.collaborators.readConversation(pullRequestNumber),
    )
    const earlier = before.postedComment(body)
    if (earlier !== null) return earlier.id()
    const { commentId } = await this.collaborators.commentOnPullRequest({ pullRequestNumber, body })
    return commentId
  }
}
