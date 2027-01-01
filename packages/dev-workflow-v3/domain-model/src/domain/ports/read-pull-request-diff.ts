/**
 * @riviere-role domain-port
 * @riviere-role-justification The reviewers read the change under review. The diff is a current external fact, not restored aggregate state.
 */
export type ReadPullRequestDiff = (range: {
  readonly worktreePath: string
  /** The commit before the first change. */
  readonly from: string
  readonly to: string
}) => Promise<{ readonly diff: string }>
