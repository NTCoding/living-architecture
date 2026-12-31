import type {
  PlanningDocumentType,
  ThreadStatus,
} from '@software-factory/planning-published-language'
import type { CommentThreadListQueryModel } from '../../queries/list-comment-threads'
import type { PlanningStorageClient } from './planning-storage-client'

/** @riviere-role query-model-loader */
export class CommentThreadListLoader {
  constructor(private readonly storage: PlanningStorageClient) {}

  async load(input: {
    readonly epicSlug?: string
    readonly docType?: PlanningDocumentType
    readonly status?: ThreadStatus
  }): Promise<CommentThreadListQueryModel> {
    const allRecords = await this.storage.listEpicRecords()
    const matchingRecords =
      input.epicSlug === undefined
        ? allRecords
        : allRecords.filter((record) => record.epic.slug === input.epicSlug)
    const threads = matchingRecords
      .flatMap((record) => record.threads)
      .filter((thread) => input.docType === undefined || thread.docType === input.docType)
      .filter((thread) => input.status === undefined || thread.status === input.status)
    return { threads }
  }
}
