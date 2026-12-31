import { Epic } from '@software-factory/planning-domain-model'
import {
  computeEpicRecordRevision,
  StorageDuplicateEpicError,
  StorageEpicCodeTakenError,
  StorageMissingEpicError,
  StorageRevisionConflictError,
  type PlanningStorageClient,
} from './planning-storage-client'
import { DuplicateEpicError } from './duplicate-epic-error'
import { EpicCodeTakenError } from './epic-code-taken-error'
import { EpicNotFoundError } from './epic-not-found-error'
import { EpicRevisionConflictError } from './epic-revision-conflict-error'

/** @riviere-role aggregate-repository */
export class EpicRepository {
  constructor(private readonly storage: PlanningStorageClient) {}

  async load(): Promise<Epic[]> {
    const records = await this.storage.listEpicRecords()
    return records.map((record) =>
      Epic.rehydrate({
        ...record,
        loadedRevision: computeEpicRecordRevision(record),
      }),
    )
  }

  async loadBySlug(slug: string): Promise<Epic> {
    const record = await this.storage.getEpicRecord(slug)
    if (record === null) {
      throw new EpicNotFoundError(slug)
    }
    return Epic.rehydrate({
      ...record,
      loadedRevision: computeEpicRecordRevision(record),
    })
  }

  async saveNew(epic: Epic): Promise<void> {
    try {
      await this.storage.saveEpicRecord(
        {
          epic: epic.toSnapshot(),
          documents: epic.toDocumentSnapshots(),
          threads: epic.toThreadSnapshots(),
          agentEdits: epic.toAgentEditSnapshots(),
          questions: epic.toQuestionSnapshots(),
          agentRequests: epic.toAgentRequestSnapshots(),
        },
        { kind: 'create-new' },
      )
    } catch (error) {
      if (error instanceof StorageDuplicateEpicError) {
        throw new DuplicateEpicError(epic.toSnapshot().slug)
      }
      if (error instanceof StorageEpicCodeTakenError) {
        throw new EpicCodeTakenError(epic.toSnapshot().code)
      }
      throw error
    }
  }

  async save(epic: Epic): Promise<void> {
    try {
      await this.storage.saveEpicRecord(
        {
          epic: epic.toSnapshot(),
          documents: epic.toDocumentSnapshots(),
          threads: epic.toThreadSnapshots(),
          agentEdits: epic.toAgentEditSnapshots(),
          questions: epic.toQuestionSnapshots(),
          agentRequests: epic.toAgentRequestSnapshots(),
        },
        {
          kind: 'update-existing',
          expectedEpicRevision: epic.expectedRevision(),
          expectedDocumentRevisions: epic.pendingDocumentRevisions(),
        },
      )
    } catch (error) {
      if (error instanceof StorageRevisionConflictError) {
        throw new EpicRevisionConflictError(error.expectedRevision, error.actualRevision)
      }
      if (error instanceof StorageMissingEpicError) {
        throw new EpicNotFoundError(epic.toSnapshot().slug)
      }
      throw error
    }
  }
}
