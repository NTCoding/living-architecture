/** @riviere-role command-use-case-input */
export interface CommentOnPullRequestInput {
  readonly pullRequestNumber: number
  readonly body: string
}

/** @riviere-role command-use-case-result */
export interface CommentOnPullRequestResult {
  readonly commentId: number
}

/** @riviere-role command-use-case */
export class CommentOnPullRequest {
  constructor(
    private readonly commentOnPullRequest: (
      request: CommentOnPullRequestInput,
    ) => Promise<CommentOnPullRequestResult>,
  ) {}

  async execute(input: CommentOnPullRequestInput): Promise<CommentOnPullRequestResult> {
    const { commentId } = await this.commentOnPullRequest({
      pullRequestNumber: input.pullRequestNumber,
      body: input.body,
    })
    return { commentId }
  }
}
