import { ReviewThread } from '@living-architecture/dev-workflow-v3-domain-model'

/** @riviere-role query-model-value */
export interface OpenReviewThread {
  readonly id: string
  readonly line: number | null
  readonly authors: readonly string[]
  readonly latestComment: string
}

/** @riviere-role query-model */
export interface OpenReviewThreadsOfFile {
  readonly file: string | null
  readonly threads: readonly OpenReviewThread[]
}

/**
 * The review threads of a pull request that nobody resolved yet, file by file.
 *
 * @riviere-role query-model
 */
export class OpenReviewThreads {
  private constructor(
    readonly pullRequestNumber: number,
    readonly url: string,
    readonly files: readonly OpenReviewThreadsOfFile[],
  ) {}

  static parse(
    pullRequest: { readonly number: number; readonly url: string },
    written: readonly unknown[],
  ): OpenReviewThreads {
    const open = written
      .map((thread) => ReviewThread.parse(thread))
      .filter((thread) => thread.isOpen())
    const files = [...new Set(open.map((thread) => thread.file()))].map((file) => ({
      file,
      threads: open
        .filter((thread) => thread.file() === file)
        .map((thread) => ({
          id: thread.id(),
          line: thread.line(),
          authors: thread.authors(),
          latestComment: thread.latestComment().headline(),
        })),
    }))
    return new OpenReviewThreads(pullRequest.number, pullRequest.url, files)
  }

  count(): number {
    return this.files.reduce((total, { threads }) => total + threads.length, 0)
  }
}
