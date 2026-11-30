import type {
  AgentEditNoticeSnapshot,
  AgentRequestSnapshot,
  CommentThreadSnapshot,
  EpicSnapshot,
  PlanningDocumentSnapshot,
  PlanningDocumentType,
  PlanningStageQuestions,
} from '@software-factory/planning-published-language'

/** @riviere-role external-client-model */
export interface StoredEpicRecord {
  readonly epic: EpicSnapshot
  readonly documents: readonly PlanningDocumentSnapshot[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
  readonly questions: readonly PlanningStageQuestions[]
  readonly agentRequests: readonly AgentRequestSnapshot[]
}

/** @riviere-role external-client-model */
export interface SaveEpicRecordOptions {
  readonly isNew?: boolean | undefined
  readonly expectedDocumentRevisions?: ReadonlyMap<PlanningDocumentType, string> | undefined
}

/** @riviere-role external-client-model */
export interface PlanningStorageClient {
  listEpicRecords(): Promise<readonly StoredEpicRecord[]>
  getEpicRecord(slug: string): Promise<StoredEpicRecord | null>
  saveEpicRecord(record: StoredEpicRecord, options?: SaveEpicRecordOptions): Promise<void>
}

/** @riviere-role external-client-error */
export class StorageDuplicateEpicError extends Error {
  constructor(slug: string) {
    super(`Epic '${slug}' already exists in storage.`)
    this.name = 'StorageDuplicateEpicError'
  }
}

/** @riviere-role external-client-error */
export class StorageRevisionConflictError extends Error {
  constructor(
    readonly expectedRevision: string,
    readonly actualRevision: string,
  ) {
    super(`Document revision conflict: expected '${expectedRevision}', actual '${actualRevision}'.`)
    this.name = 'StorageRevisionConflictError'
  }
}
