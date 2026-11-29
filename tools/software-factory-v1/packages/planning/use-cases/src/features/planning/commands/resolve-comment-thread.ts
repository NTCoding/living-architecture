import {
  CommentThread,
  CommentThreadNotFoundError,
  type PlanningStorePort,
} from '@software-factory/planning-domain-model'
import type { CommentThreadSnapshot } from '@software-factory/planning-published-language'

/** @riviere-role command-use-case-input */
export interface ResolveCommentThreadInput {
  readonly epicSlug: string
  readonly threadId: string
  readonly nowIso?: string
}

/** @riviere-role command-use-case-result */
export interface ResolveCommentThreadResult {
  readonly thread: CommentThreadSnapshot
}

/** @riviere-role command-use-case */
export class ResolveCommentThread {
  constructor(private readonly store: PlanningStorePort) {}

  async execute(input: ResolveCommentThreadInput): Promise<ResolveCommentThreadResult> {
    const threads = await this.store.listThreads(input.epicSlug)
    const current = threads.find((thread) => thread.id === input.threadId)
    if (current === undefined) {
      throw new CommentThreadNotFoundError(input.threadId)
    }
    const updated = CommentThread.fromSnapshot(current)
      .resolve(input.nowIso ?? new Date().toISOString())
      .toSnapshot()
    await this.store.saveThread(updated)
    return { thread: updated }
  }
}
