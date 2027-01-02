import type {
  CommentThreadSnapshot,
  PlanningAuthorRole,
} from '@software-factory/planning-published-language'
import type { EpicRepository } from '../data-access/planning/epic-repository'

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

/**
 * Adds a message to a thread. A message of the person always needs a reply, so it opens a resolved
 * thread again.
 * @riviere-role command-use-case
 */
export class ReplyToCommentThread {
  constructor(private readonly epics: EpicRepository) {}

  async execute(input: ReplyToCommentThreadInput): Promise<ReplyToCommentThreadResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    const nowIso = input.nowIso ?? new Date().toISOString()
    const replied = epic.replyToCommentThread({
      threadId: input.threadId,
      author: input.author,
      body: input.body,
      ...(input.messageId === undefined ? {} : { messageId: input.messageId }),
      nowIso,
    })
    const thread =
      replied.status === 'resolved'
        ? epic.reopenCommentThread({ threadId: input.threadId, nowIso })
        : replied
    if (input.author === 'human') {
      epic.requestAgentWork({ job: 'comment-raised', stage: epic.toSnapshot().stage })
    }
    await this.epics.save(epic)
    return { thread }
  }
}
