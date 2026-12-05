import {
  createCanonicalPlanningFixtures,
  type PlanningFixtureSeed,
} from './canonical-planning-fixtures'
import {
  computeEpicRecordRevision,
  StorageDuplicateEpicError,
  StorageRevisionConflictError,
  type PlanningStorageClient,
  type SaveEpicRecordMode,
  type StoredEpicRecord,
} from './planning-storage-client'

function recordsFromSeed(seed: PlanningFixtureSeed): Map<string, StoredEpicRecord> {
  const map = new Map<string, StoredEpicRecord>()
  for (const epic of seed.epics) {
    map.set(epic.slug, {
      epic,
      documents: seed.documents.filter((doc) => doc.epicSlug === epic.slug),
      threads: seed.threads.filter((thread) => thread.epicSlug === epic.slug),
      agentEdits: seed.agentEdits.filter((notice) => notice.epicSlug === epic.slug),
      questions: seed.questions.filter((questions) => questions.epicSlug === epic.slug),
      agentRequests: seed.agentRequests[epic.slug] ?? [],
    })
  }
  return map
}

/** @riviere-role data-access-storage */
export class InMemoryPlanningStorageClient implements PlanningStorageClient {
  private readonly records: Map<string, StoredEpicRecord>

  constructor(seed: PlanningFixtureSeed = createCanonicalPlanningFixtures()) {
    this.records = recordsFromSeed(seed)
  }

  async listEpicRecords(): Promise<readonly StoredEpicRecord[]> {
    return Array.from(this.records.values())
  }

  async getEpicRecord(slug: string): Promise<StoredEpicRecord | null> {
    return this.records.get(slug) ?? null
  }

  async saveEpicRecord(record: StoredEpicRecord, mode: SaveEpicRecordMode): Promise<void> {
    const existing = this.records.get(record.epic.slug)
    if (mode.kind === 'create-new' && existing !== undefined) {
      throw new StorageDuplicateEpicError(record.epic.slug)
    }
    if (mode.kind === 'update-existing' && existing !== undefined) {
      const actualRevision = computeEpicRecordRevision(existing)
      if (actualRevision !== mode.expectedEpicRevision) {
        throw new StorageRevisionConflictError(mode.expectedEpicRevision, actualRevision)
      }
      for (const [docType, expectedRevision] of mode.expectedDocumentRevisions.entries()) {
        const currentDoc = existing.documents.find((doc) => doc.docType === docType)
        if (currentDoc !== undefined && currentDoc.revision !== expectedRevision) {
          throw new StorageRevisionConflictError(expectedRevision, currentDoc.revision)
        }
      }
    }
    this.records.set(record.epic.slug, record)
  }
}
