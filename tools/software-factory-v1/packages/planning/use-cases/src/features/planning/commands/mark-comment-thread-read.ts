import type { CommentThreadSnapshot } from '@software-factory/planning-published-language'
import type { EpicRepository } from '../data-access/planning/epic-repository'

/** @riviere-role command-use-case-input */
export interface MarkCommentThreadReadInput {
  readonly epicSlug: string
  readonly threadId: string
}

/** @riviere-role command-use-case-result */
export interface MarkCommentThreadReadResult {
  readonly thread: CommentThreadSnapshot
}

/** @riviere-role command-use-case */
export class MarkCommentThreadRead {
  constructor(private readonly epics: EpicRepository) {}

  async execute(input: MarkCommentThreadReadInput): Promise<MarkCommentThreadReadResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    const marked = epic.markCommentThreadRead({ threadId: input.threadId })
    if (marked.changed) {
      await this.epics.save(epic)
    }
    return { thread: marked.thread }
  }
}
