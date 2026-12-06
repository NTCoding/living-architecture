import type {
  PlanningDocumentType,
  ThreadStatus,
} from '@software-factory/planning-published-language'
import type { CommentThreadListLoader } from '../data-access/planning/planning-query-loaders'
import type { CommentThreadListQueryModel } from './planning-query-models'

/** @riviere-role query-model-use-case-input */
export interface ListCommentThreadsInput {
  readonly epicSlug?: string
  readonly docType?: PlanningDocumentType
  readonly status?: ThreadStatus
}

/** @riviere-role query-model-use-case */
export class ListCommentThreads {
  constructor(private readonly loader: CommentThreadListLoader) {}

  execute(input: ListCommentThreadsInput): Promise<CommentThreadListQueryModel> {
    return this.loader.load(input)
  }
}
