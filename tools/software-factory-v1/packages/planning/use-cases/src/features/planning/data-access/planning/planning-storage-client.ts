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

/** @riviere-role data-access-storage */
export function assertNewEpicIsUnique(
  record: StoredEpicRecord,
  existing: readonly StoredEpicRecord[],
): void {
  if (existing.some((candidate) => candidate.epic.slug === record.epic.slug)) {
    throw new StorageDuplicateEpicError(record.epic.slug)
  }
  if (existing.some((candidate) => candidate.epic.code === record.epic.code)) {
    throw new StorageEpicCodeTakenError(record.epic.code)
  }
}

/** @riviere-role data-access-storage */
export function assertEpicIsUnchanged(
  record: StoredEpicRecord,
  existing: StoredEpicRecord | null,
  mode: Extract<SaveEpicRecordMode, { readonly kind: 'update-existing' }>,
): void {
  if (existing === null) {
    throw new StorageMissingEpicError(record.epic.slug)
  }
  const actualRevision = computeEpicRecordRevision(existing)
  if (actualRevision !== mode.expectedEpicRevision) {
    throw new StorageRevisionConflictError(mode.expectedEpicRevision, actualRevision)
  }
  for (const [docType, expectedRevision] of mode.expectedDocumentRevisions.entries()) {
    const current = existing.documents.find((document) => document.docType === docType)
    if (current !== undefined && current.revision !== expectedRevision) {
      throw new StorageRevisionConflictError(expectedRevision, current.revision)
    }
  }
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
export class StorageMissingEpicError extends Error {
  constructor(slug: string) {
    super(`Epic '${slug}' is no longer in storage.`)
    this.name = 'StorageMissingEpicError'
  }
}

/** @riviere-role data-access-error */
export class StorageEpicCodeTakenError extends Error {
  constructor(code: string) {
    super(`An epic with the code '${code}' already exists in storage.`)
    this.name = 'StorageEpicCodeTakenError'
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
