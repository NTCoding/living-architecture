import type { CommentThreadSnapshot } from '@software-factory/planning-published-language'
import type { EpicRepository } from '../data-access/planning/epic-repository'

/** @riviere-role command-use-case-input */
export interface ReopenCommentThreadInput {
  readonly epicSlug: string
  readonly threadId: string
  readonly nowIso?: string
}

/** @riviere-role command-use-case-result */
export interface ReopenCommentThreadResult {
  readonly thread: CommentThreadSnapshot
}

/** @riviere-role command-use-case */
export class ReopenCommentThread {
  constructor(private readonly epics: EpicRepository) {}

  async execute(input: ReopenCommentThreadInput): Promise<ReopenCommentThreadResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    const thread = epic.reopenCommentThread({
      threadId: input.threadId,
      nowIso: input.nowIso ?? new Date().toISOString(),
    })
    await this.epics.save(epic)
    return { thread }
  }
}
