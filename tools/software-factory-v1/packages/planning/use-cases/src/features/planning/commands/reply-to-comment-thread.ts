import {
  CommentThread,
  CommentThreadNotFoundError,
  type PlanningStorePort,
} from '@software-factory/planning-domain-model'
import type {
  CommentThreadSnapshot,
  PlanningAuthorRole,
} from '@software-factory/planning-published-language'

/** @riviere-role command-use-case-input */
export interface ReplyToCommentThreadInput {
  readonly epicSlug: string
  readonly threadId: string
  readonly author: PlanningAuthorRole
  readonly body: string
  readonly messageId?: string
  readonly nowIso?: string
}

/** @riviere-role command-use-case-result */
export interface ReplyToCommentThreadResult {
  readonly thread: CommentThreadSnapshot
}

/** @riviere-role command-use-case */
export class ReplyToCommentThread {
  constructor(private readonly store: PlanningStorePort) {}

  async execute(input: ReplyToCommentThreadInput): Promise<ReplyToCommentThreadResult> {
    const threads = await this.store.listThreads(input.epicSlug)
    const current = threads.find((thread) => thread.id === input.threadId)
    if (current === undefined) {
      throw new CommentThreadNotFoundError(input.threadId)
    }
    const nowIso = input.nowIso ?? new Date().toISOString()
    const updated = CommentThread.fromSnapshot(current)
      .reply({
        messageId: input.messageId ?? `m-${current.messages.length + 1}-${nowIso}`,
        author: input.author,
        body: input.body,
        nowIso,
      })
      .toSnapshot()
    await this.store.saveThread(updated)
    return { thread: updated }
  }
}
