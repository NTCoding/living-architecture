import {
  DocumentRevision,
  type AgentEditNoticeSnapshot,
  type AgentRequestSnapshot,
  type CommentThreadSnapshot,
  type EpicSnapshot,
  type PlanningDocumentSnapshot,
  type PlanningDocumentType,
  type PlanningStageQuestions,
} from '@software-factory/planning-published-language'

/** @riviere-role data-access-model */
export interface StoredEpicRecord {
  readonly epic: EpicSnapshot
  readonly documents: readonly PlanningDocumentSnapshot[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
  readonly questions: readonly PlanningStageQuestions[]
  readonly agentRequests: readonly AgentRequestSnapshot[]
}

/** @riviere-role data-access-model */
export type SaveEpicRecordMode =
  | { readonly kind: 'create-new' }
  | {
      readonly kind: 'update-existing'
      readonly expectedEpicRevision: string
      readonly expectedDocumentRevisions: ReadonlyMap<PlanningDocumentType, string>
    }

/** @riviere-role data-access-storage */
export function computeEpicRecordRevision(record: StoredEpicRecord): string {
  return DocumentRevision.fromContent(
    JSON.stringify({
      epic: record.epic,
      documents: record.documents,
      threads: record.threads,
      agentEdits: record.agentEdits,
      questions: record.questions,
      agentRequests: record.agentRequests,
    }),
  ).toString()
}

/** @riviere-role data-access-model */
export interface PlanningStorageClient {
  listEpicRecords(): Promise<readonly StoredEpicRecord[]>
  getEpicRecord(slug: string): Promise<StoredEpicRecord | null>
  saveEpicRecord(record: StoredEpicRecord, mode: SaveEpicRecordMode): Promise<void>
}

/** @riviere-role data-access-error */
export class StorageDuplicateEpicError extends Error {
  constructor(slug: string) {
    super(`Epic '${slug}' already exists in storage.`)
    this.name = 'StorageDuplicateEpicError'
  }
}

/** @riviere-role data-access-error */
export class StorageRevisionConflictError extends Error {
  constructor(
    readonly expectedRevision: string,
    readonly actualRevision: string,
  ) {
    super(
      `Epic or document revision conflict: expected '${expectedRevision}', actual '${actualRevision}'.`,
    )
    this.name = 'StorageRevisionConflictError'
  }
}
