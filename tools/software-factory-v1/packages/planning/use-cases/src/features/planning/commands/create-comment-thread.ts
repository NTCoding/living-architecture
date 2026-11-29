import {
  CommentThread,
  EpicNotFoundError,
  type PlanningStorePort,
} from '@software-factory/planning-domain-model'
import type {
  CommentThreadSnapshot,
  PlanningAuthorRole,
  PlanningDocumentType,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'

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
  constructor(private readonly store: PlanningStorePort) {}

  async execute(input: CreateCommentThreadInput): Promise<CreateCommentThreadResult> {
    const epic = await this.store.getEpic(input.epicSlug)
    if (epic === null) {
      throw new EpicNotFoundError(input.epicSlug)
    }
    const existing = await this.store.listThreads(input.epicSlug)
    const nowIso = input.nowIso ?? new Date().toISOString()
    const id = input.threadId ?? `T-${String(existing.length + 1).padStart(2, '0')}`
    const messageId = input.messageId ?? `m-${nowIso}-${existing.length + 1}`
    const thread = CommentThread.fromNewThread({
      id,
      epicSlug: input.epicSlug,
      docType: input.docType,
      anchor: input.anchor,
      messageId,
      author: input.author ?? 'human',
      body: input.body,
      nowIso,
    }).toSnapshot()
    await this.store.saveThread(thread)
    return { thread }
  }
}
