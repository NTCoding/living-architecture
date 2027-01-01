import type {
  CommentThreadSnapshot,
  PlanningDocumentSnapshot,
} from '@software-factory/planning-published-language'
import { CommentThread } from './comment-thread'

/** @riviere-role domain-error */
export class CommentThreadNotFoundError extends Error {
  constructor(threadId: string) {
    super(`Comment thread '${threadId}' was not found.`)
    this.name = 'CommentThreadNotFoundError'
  }
}

/** @riviere-role domain-error */
export class CommentThreadResolvedError extends Error {
  constructor(threadId: string) {
    super(`Comment thread '${threadId}' is resolved, so the agent can't answer it any more.`)
    this.name = 'CommentThreadResolvedError'
  }
}

/**
 * @riviere-role value-object
 * The comment threads of one epic, with at most one thread for each id.
 */
export class CommentThreadCollection {
  declare private readonly brand: 'CommentThreadCollection'

  private constructor(private readonly threads: readonly CommentThread[]) {}

  static fromSnapshots(snapshots: readonly CommentThreadSnapshot[]): CommentThreadCollection {
    return new CommentThreadCollection(
      snapshots.map((snapshot) => CommentThread.fromSnapshot(snapshot)),
    )
  }

  nextOrdinal(): number {
    return this.threads.length + 1
  }

  openCount(): number {
    return this.threads.filter((thread) => thread.isOpen()).length
  }

  withId(threadId: string): CommentThread {
    const found = this.threads.find((thread) => thread.id === threadId)
    if (found === undefined) {
      throw new CommentThreadNotFoundError(threadId)
    }
    return found
  }

  openWithId(threadId: string): CommentThread {
    const thread = this.withId(threadId)
    if (!thread.isOpen()) {
      throw new CommentThreadResolvedError(threadId)
    }
    return thread
  }

  add(thread: CommentThread): CommentThreadCollection {
    return new CommentThreadCollection([...this.threads, thread])
  }

  replace(updated: CommentThread): CommentThreadCollection {
    return new CommentThreadCollection(
      this.threads.map((thread) => (thread.id === updated.id ? updated : thread)),
    )
  }

  reconcileWithDocument(input: {
    readonly document: PlanningDocumentSnapshot
    readonly nowIso: string
  }): {
    readonly threads: CommentThreadCollection
    readonly detachedThreadIds: readonly string[]
  } {
    const reconciled = this.threads.map((thread) => ({
      before: thread.toSnapshot(),
      after:
        thread.toSnapshot().docType === input.document.docType
          ? thread.reconcileWithMarkdown(input.document.markdown, input.nowIso)
          : thread,
    }))
    return {
      threads: new CommentThreadCollection(reconciled.map(({ after }) => after)),
      detachedThreadIds: reconciled
        .filter(
          ({ before, after }) =>
            before.anchorState !== 'detached' && after.toSnapshot().anchorState === 'detached',
        )
        .map(({ before }) => before.id),
    }
  }

  toSnapshots(): readonly CommentThreadSnapshot[] {
    return this.threads.map((thread) => thread.toSnapshot())
  }
}
