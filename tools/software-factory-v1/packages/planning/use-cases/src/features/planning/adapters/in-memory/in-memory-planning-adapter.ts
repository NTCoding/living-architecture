import type { PlanningStorePort } from '@software-factory/planning-domain-model'
import type {
  AgentEditNoticeSnapshot,
  CommentThreadSnapshot,
  EpicSnapshot,
  PlanningDocumentSnapshot,
  PlanningDocumentType,
  WritePlanningDocumentStoreInput,
  WritePlanningDocumentStoreResult,
} from '@software-factory/planning-published-language'
import {
  createCanonicalPlanningFixtures,
  type PlanningFixtureSeed,
} from '../../../../infra/external-clients/planning-fixtures/canonical-planning-fixtures'

function documentKey(slug: string, docType: PlanningDocumentType): string {
  return `${slug}::${docType}`
}

/** @riviere-role domain-port-adapter */
export class InMemoryPlanningAdapter implements PlanningStorePort {
  private readonly epics = new Map<string, EpicSnapshot>()
  private readonly documents = new Map<string, PlanningDocumentSnapshot>()
  private readonly threads = new Map<string, CommentThreadSnapshot>()
  private readonly agentEdits = new Map<string, AgentEditNoticeSnapshot>()

  constructor(seed: PlanningFixtureSeed = createCanonicalPlanningFixtures()) {
    this.seedFrom(seed)
  }

  static empty(): InMemoryPlanningAdapter {
    return new InMemoryPlanningAdapter({
      epics: [],
      documents: [],
      threads: [],
      agentEdits: [],
    })
  }

  private seedFrom(seed: PlanningFixtureSeed): void {
    this.epics.clear()
    this.documents.clear()
    this.threads.clear()
    this.agentEdits.clear()
    for (const epic of seed.epics) {
      this.epics.set(epic.slug, epic)
    }
    for (const doc of seed.documents) {
      this.documents.set(documentKey(doc.epicSlug, doc.docType), doc)
    }
    for (const thread of seed.threads) {
      this.threads.set(thread.id, thread)
    }
    for (const notice of seed.agentEdits) {
      this.agentEdits.set(notice.id, notice)
    }
  }

  async listEpics(): Promise<readonly EpicSnapshot[]> {
    return Array.from(this.epics.values())
  }

  async getEpic(slug: string): Promise<EpicSnapshot | null> {
    return this.epics.get(slug) ?? null
  }

  async saveEpic(epic: EpicSnapshot): Promise<void> {
    this.epics.set(epic.slug, epic)
  }

  async readDocument(
    slug: string,
    docType: PlanningDocumentType,
  ): Promise<PlanningDocumentSnapshot | null> {
    return this.documents.get(documentKey(slug, docType)) ?? null
  }

  async createDocument(document: PlanningDocumentSnapshot): Promise<void> {
    this.documents.set(documentKey(document.epicSlug, document.docType), document)
  }

  async writeDocument(
    input: WritePlanningDocumentStoreInput,
  ): Promise<WritePlanningDocumentStoreResult> {
    const key = documentKey(input.epicSlug, input.docType)
    const current = this.documents.get(key)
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
    this.documents.set(key, updated)
    return { status: 'saved', document: updated }
  }

  async listThreads(
    slug: string,
    docType?: PlanningDocumentType,
  ): Promise<readonly CommentThreadSnapshot[]> {
    return Array.from(this.threads.values()).filter(
      (thread) => thread.epicSlug === slug && (docType === undefined || thread.docType === docType),
    )
  }

  async saveThread(thread: CommentThreadSnapshot): Promise<void> {
    this.threads.set(thread.id, thread)
  }

  async listAgentEdits(
    slug: string,
    docType?: PlanningDocumentType,
  ): Promise<readonly AgentEditNoticeSnapshot[]> {
    return Array.from(this.agentEdits.values()).filter(
      (notice) => notice.epicSlug === slug && (docType === undefined || notice.docType === docType),
    )
  }

  async saveAgentEdit(notice: AgentEditNoticeSnapshot): Promise<void> {
    this.agentEdits.set(notice.id, notice)
  }
}
