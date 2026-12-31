import type { ReadPullRequestDiff as ReadPullRequestDiffPort } from '@living-architecture/dev-workflow-v3-domain-model/domain/ports/read-pull-request-diff'

type ReadChangesSince = (request: {
  readonly worktreePath: string
  readonly commitSha: string
}) => Promise<string>

/** @riviere-role command-use-case-input */
export interface ReadPullRequestDiffInput {
  readonly pullRequestNumber: number
  readonly worktreePath: string
  /** The commit that was reviewed before, or null for the whole pull request. */
  readonly since: string | null
}

/** @riviere-role command-use-case-result */
export interface ReadPullRequestDiffResult {
  readonly diff: string
}

/** @riviere-role command-use-case */
export class ReadPullRequestDiff {
  constructor(
    private readonly readPullRequestDiff: ReadPullRequestDiffPort,
    private readonly readChangesSince: ReadChangesSince,
  ) {}

  async execute(input: ReadPullRequestDiffInput): Promise<ReadPullRequestDiffResult> {
    if (input.since !== null) {
      const { worktreePath, since: commitSha } = input
      return { diff: await this.readChangesSince({ worktreePath, commitSha }) }
    }
    const { diff } = await this.readPullRequestDiff({
      pullRequestNumber: input.pullRequestNumber,
    })
    return { diff }
  }
}
