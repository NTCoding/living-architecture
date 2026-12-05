import {
  parseAgentEditNoticeSnapshot,
  parseAgentRequest,
  parseCommentThreadSnapshot,
  parseEpicSnapshot,
  parsePlanningDocumentSnapshot,
  parsePlanningStageQuestions,
  type AgentRequestSnapshot,
  type EpicSnapshot,
} from '@software-factory/planning-published-language'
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
import type { KeyValueStorage } from '../../../../infra/external-clients/browser-storage/key-value-storage'

const STORAGE_KEY = 'sf-v1:planning'

function parseArrayItems<T>(
  items: unknown,
  parser: (
    item: unknown,
  ) =>
    | { readonly success: true; readonly data: T }
    | { readonly success: false; readonly issues: readonly string[] },
): readonly T[] | null {
  if (!Array.isArray(items)) {
    return null
  }
  const results: T[] = []
  for (const item of items) {
    const parsed = parser(item)
    if (!parsed.success) {
      return null
    }
    results.push(parsed.data)
  }
  return results
}

function parseAgentRequestsByEpic(
  value: unknown,
): Readonly<Record<string, readonly AgentRequestSnapshot[]>> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null
  }
  const parsedEntries: [string, readonly AgentRequestSnapshot[]][] = []
  for (const [slug, requests] of Object.entries(value)) {
    const parsed = parseArrayItems(requests, parseAgentRequest)
    if (parsed === null) {
      return null
    }
    parsedEntries.push([slug, parsed])
  }
  return Object.fromEntries(parsedEntries)
}

function parseSeedSafe(raw: string | null): PlanningFixtureSeed | null {
  if (raw === null) {
    return null
  }
  const parsed: unknown = JSON.parse(raw)
  if (typeof parsed !== 'object' || parsed === null) {
    return null
  }
  const candidate = Object.fromEntries(Object.entries(parsed))
  const epics = parseArrayItems(candidate['epics'], parseEpicSnapshot)
  const documents = parseArrayItems(candidate['documents'], parsePlanningDocumentSnapshot)
  const threads = parseArrayItems(candidate['threads'], parseCommentThreadSnapshot)
  const agentEdits = parseArrayItems(candidate['agentEdits'], parseAgentEditNoticeSnapshot)
  const questions = parseArrayItems(candidate['questions'], parsePlanningStageQuestions)
  const agentRequests = parseAgentRequestsByEpic(candidate['agentRequests'])
  if (
    epics === null ||
    documents === null ||
    threads === null ||
    agentEdits === null ||
    questions === null ||
    agentRequests === null
  ) {
    return null
  }
  return { epics, documents, threads, agentEdits, questions, agentRequests }
}

function loadOrSeed(storage: KeyValueStorage): PlanningFixtureSeed {
  const existing = parseSeedSafe(storage.getItem(STORAGE_KEY))
  if (existing !== null) {
    return existing
  }
  const seeded = createCanonicalPlanningFixtures()
  storage.setItem(STORAGE_KEY, JSON.stringify(seeded))
  return seeded
}

function buildRecordForEpic(epic: EpicSnapshot, seed: PlanningFixtureSeed): StoredEpicRecord {
  return {
    epic,
    documents: seed.documents.filter((doc) => doc.epicSlug === epic.slug),
    threads: seed.threads.filter((thread) => thread.epicSlug === epic.slug),
    agentEdits: seed.agentEdits.filter((notice) => notice.epicSlug === epic.slug),
    questions: seed.questions.filter((questions) => questions.epicSlug === epic.slug),
    agentRequests: seed.agentRequests[epic.slug] ?? [],
  }
}

/** @riviere-role data-access-storage */
export class LocalStoragePlanningStorageClient implements PlanningStorageClient {
  constructor(private readonly storage: KeyValueStorage) {
    loadOrSeed(this.storage)
  }

  resetToFixtures(): void {
    const seeded = createCanonicalPlanningFixtures()
    this.storage.setItem(STORAGE_KEY, JSON.stringify(seeded))
  }

  private readState(): PlanningFixtureSeed {
    return loadOrSeed(this.storage)
  }

  private writeState(seed: PlanningFixtureSeed): void {
    this.storage.setItem(STORAGE_KEY, JSON.stringify(seed))
  }

  async listEpicRecords(): Promise<readonly StoredEpicRecord[]> {
    const seed = this.readState()
    return seed.epics.map((epic) => buildRecordForEpic(epic, seed))
  }

  async getEpicRecord(slug: string): Promise<StoredEpicRecord | null> {
    const seed = this.readState()
    const epic = seed.epics.find((item) => item.slug === slug)
    if (epic === undefined) {
      return null
    }
    return buildRecordForEpic(epic, seed)
  }

  async saveEpicRecord(record: StoredEpicRecord, mode: SaveEpicRecordMode): Promise<void> {
    const state = this.readState()
    const existingEpic = state.epics.find((epic) => epic.slug === record.epic.slug)
    if (mode.kind === 'create-new' && existingEpic !== undefined) {
      throw new StorageDuplicateEpicError(record.epic.slug)
    }
    if (mode.kind === 'update-existing' && existingEpic !== undefined) {
      const actualRevision = computeEpicRecordRevision(buildRecordForEpic(existingEpic, state))
      if (actualRevision !== mode.expectedEpicRevision) {
        throw new StorageRevisionConflictError(mode.expectedEpicRevision, actualRevision)
      }
      for (const [docType, expectedRevision] of mode.expectedDocumentRevisions.entries()) {
        const currentDoc = state.documents.find(
          (doc) => doc.epicSlug === record.epic.slug && doc.docType === docType,
        )
        if (currentDoc !== undefined && currentDoc.revision !== expectedRevision) {
          throw new StorageRevisionConflictError(expectedRevision, currentDoc.revision)
        }
      }
    }
    const slug = record.epic.slug
    this.writeState({
      epics: [...state.epics.filter((epic) => epic.slug !== slug), record.epic],
      documents: [...state.documents.filter((doc) => doc.epicSlug !== slug), ...record.documents],
      threads: [...state.threads.filter((thread) => thread.epicSlug !== slug), ...record.threads],
      agentEdits: [
        ...state.agentEdits.filter((notice) => notice.epicSlug !== slug),
        ...record.agentEdits,
      ],
      questions: [
        ...state.questions.filter((questions) => questions.epicSlug !== slug),
        ...record.questions,
      ],
      agentRequests: { ...state.agentRequests, [slug]: record.agentRequests },
    })
  }
}
