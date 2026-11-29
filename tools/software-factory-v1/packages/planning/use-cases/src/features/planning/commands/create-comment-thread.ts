import type {
  CommentThreadSnapshot,
  PlanningAuthorRole,
  PlanningDocumentType,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'
import type { EpicRepository } from '../data-access/planning/epic-repository'

/** @riviere-role command-use-case-input */
export interface CreateCommentThreadInput {
  readonly epicSlug: string
  readonly docType: PlanningDocumentType
  readonly anchor: TextPassageAnchor
  readonly body: string
  readonly author?: PlanningAuthorRole
  readonly threadId?: string
  readonly messageId?: string
  readonly nowIso?: string
}

/** @riviere-role command-use-case-result */
export interface CreateCommentThreadResult {
  readonly thread: CommentThreadSnapshot
}

/** @riviere-role command-use-case */
export class CreateCommentThread {
  constructor(private readonly epics: EpicRepository) {}

  async execute(input: CreateCommentThreadInput): Promise<CreateCommentThreadResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    const nowIso = input.nowIso ?? new Date().toISOString()
    const thread = epic.addCommentThread({
      docType: input.docType,
      anchor: input.anchor,
      author: input.author ?? 'human',
      body: input.body,
      ...(input.threadId === undefined ? {} : { threadId: input.threadId }),
      ...(input.messageId === undefined ? {} : { messageId: input.messageId }),
      nowIso,
    })
    await this.epics.save(epic)
    return { thread }
  }
}
