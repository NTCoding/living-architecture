import type { PlanningStorePort } from '@software-factory/planning-domain-model'
import {
  parseAgentEditNoticeSnapshot,
  parseCommentThreadSnapshot,
  parseEpicSnapshot,
  parsePlanningDocumentSnapshot,
  type AgentEditNoticeSnapshot,
  type CommentThreadSnapshot,
  type EpicSnapshot,
  type PlanningDocumentSnapshot,
  type PlanningDocumentType,
  type WritePlanningDocumentStoreInput,
  type WritePlanningDocumentStoreResult,
} from '@software-factory/planning-published-language'
import type { KeyValueStorage } from '../../../../infra/external-clients/browser-storage/storage-port'
import {
  createCanonicalPlanningFixtures,
  type PlanningFixtureSeed,
} from '../../../../infra/external-clients/planning-fixtures/canonical-planning-fixtures'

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
  if (epics === null || documents === null || threads === null || agentEdits === null) {
    return null
  }
  return { epics, documents, threads, agentEdits }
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

/** @riviere-role domain-port-adapter */
export class LocalStoragePlanningAdapter implements PlanningStorePort {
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

  async listEpics(): Promise<readonly EpicSnapshot[]> {
    return this.readState().epics
  }

  async getEpic(slug: string): Promise<EpicSnapshot | null> {
    return this.readState().epics.find((epic) => epic.slug === slug) ?? null
  }

  async saveEpic(epic: EpicSnapshot): Promise<void> {
    const state = this.readState()
    const others = state.epics.filter((existing) => existing.slug !== epic.slug)
    this.writeState({ ...state, epics: [...others, epic] })
  }

  async readDocument(
    slug: string,
    docType: PlanningDocumentType,
  ): Promise<PlanningDocumentSnapshot | null> {
    return (
      this.readState().documents.find((doc) => doc.epicSlug === slug && doc.docType === docType) ??
      null
    )
  }

  async createDocument(document: PlanningDocumentSnapshot): Promise<void> {
    const state = this.readState()
    const others = state.documents.filter(
      (doc) => !(doc.epicSlug === document.epicSlug && doc.docType === document.docType),
    )
    this.writeState({ ...state, documents: [...others, document] })
  }

  async writeDocument(
    input: WritePlanningDocumentStoreInput,
  ): Promise<WritePlanningDocumentStoreResult> {
    const state = this.readState()
    const current = state.documents.find(
      (doc) => doc.epicSlug === input.epicSlug && doc.docType === input.docType,
    )
    if (current === undefined) {
      return { status: 'not-found' }
    }
    if (current.revision !== input.expectedRevision) {
      return {
        status: 'conflict',
        expectedRevision: input.expectedRevision,
        actualRevision: current.revision,
        currentDocument: current,
      }
    }
    const updated: PlanningDocumentSnapshot = {
      ...current,
      markdown: input.markdown,
      revision: input.nextRevision,
      status: input.status ?? current.status,
      updatedAt: input.updatedAt,
    }
    const others = state.documents.filter(
      (doc) => !(doc.epicSlug === input.epicSlug && doc.docType === input.docType),
    )
    this.writeState({ ...state, documents: [...others, updated] })
    return { status: 'saved', document: updated }
  }

  async listThreads(
    slug: string,
    docType?: PlanningDocumentType,
  ): Promise<readonly CommentThreadSnapshot[]> {
    return this.readState().threads.filter(
      (thread) => thread.epicSlug === slug && (docType === undefined || thread.docType === docType),
    )
  }

  async saveThread(thread: CommentThreadSnapshot): Promise<void> {
    const state = this.readState()
    const others = state.threads.filter((existing) => existing.id !== thread.id)
    this.writeState({ ...state, threads: [...others, thread] })
  }

  async listAgentEdits(
    slug: string,
    docType?: PlanningDocumentType,
  ): Promise<readonly AgentEditNoticeSnapshot[]> {
    return this.readState().agentEdits.filter(
      (notice) => notice.epicSlug === slug && (docType === undefined || notice.docType === docType),
    )
  }

  async saveAgentEdit(notice: AgentEditNoticeSnapshot): Promise<void> {
    const state = this.readState()
    const others = state.agentEdits.filter((existing) => existing.id !== notice.id)
    this.writeState({ ...state, agentEdits: [...others, notice] })
  }
}
