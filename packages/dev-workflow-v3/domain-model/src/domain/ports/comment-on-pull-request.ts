/**
 * @riviere-role domain-port
 * @riviere-role-justification The workflow tells the pull request that the work is ready for a person. It also posts the findings that are not about a line of the diff. The comment id is returned so the workflow can answer such a finding.
 */
export type CommentOnPullRequest = (request: {
  readonly pullRequestNumber: number
  readonly body: string
}) => Promise<{ readonly commentId: number }>
