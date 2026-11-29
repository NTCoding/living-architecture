import type { PlanningStorePort } from '@software-factory/planning-domain-model'
import type {
  CommentThreadSnapshot,
  PlanningDocumentType,
  ThreadStatus,
} from '@software-factory/planning-published-language'

/** @riviere-role query-model-use-case-input */
export interface ListCommentThreadsInput {
  readonly epicSlug?: string
  readonly docType?: PlanningDocumentType
  readonly status?: ThreadStatus
}

/** @riviere-role query-model */
export interface CommentThreadListQueryModel {
  readonly threads: readonly CommentThreadSnapshot[]
}

/** @riviere-role query-model-use-case */
export class ListCommentThreads {
  constructor(private readonly store: PlanningStorePort) {}

  async execute(input: ListCommentThreadsInput): Promise<CommentThreadListQueryModel> {
    const slugs =
      input.epicSlug === undefined
        ? (await this.store.listEpics()).map((epic) => epic.slug)
        : [input.epicSlug]
    const groups = await Promise.all(
      slugs.map((slug) => this.store.listThreads(slug, input.docType)),
    )
    const flattened = groups.flat()
    const threads =
      input.status === undefined
        ? flattened
        : flattened.filter((thread) => thread.status === input.status)
    return { threads }
  }
}
