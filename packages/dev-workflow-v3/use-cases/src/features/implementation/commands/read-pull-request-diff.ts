import { ReviewedChange } from '@living-architecture/dev-workflow-v3-domain-model'
import type { ReadPullRequestDiff as ReadPullRequestDiffPort } from '@living-architecture/dev-workflow-v3-domain-model/domain/ports/read-pull-request-diff'

/** @riviere-role command-use-case-input */
export interface ReadPullRequestDiffInput {
  readonly worktreePath: string
  /** The commit before the first change that a reviewer has to see. */
  readonly from: string
  readonly to: string
}

/** @riviere-role command-use-case-result */
export interface ReadPullRequestDiffResult {
  readonly change:
    | { readonly kind: 'whole'; readonly diff: string }
    | { readonly kind: 'too-long'; readonly files: string }
}

/**
 * Reads the changes that a reviewer has to see, or the list of the changed files when the changes
 * are too long for one prompt.
 *
 * @riviere-role command-use-case
 */
export class ReadPullRequestDiff {
  constructor(
    private readonly readPullRequestDiff: ReadPullRequestDiffPort,
    private readonly readChangedFiles: (range: ReadPullRequestDiffInput) => Promise<unknown>,
  ) {}

  async execute(input: ReadPullRequestDiffInput): Promise<ReadPullRequestDiffResult> {
    const change = ReviewedChange.parse(await this.readChangedFiles(input))
    const tooLong = { change: { kind: 'too-long', files: change.listOfFiles() } } as const
    if (!change.mayFitInAPrompt()) return tooLong
    const { diff } = await this.readPullRequestDiff(input)
    return change.fitsInAPrompt(diff) ? { change: { kind: 'whole', diff } } : tooLong
  }
}
