import {
  CommentThread,
  DocumentRevisionConflictError,
  EpicNotFoundError,
  PlanningDocument,
  PlanningDocumentNotFoundError,
  type PlanningStorePort,
} from '@software-factory/planning-domain-model'
import type {
  DocumentStatus,
  PlanningDocumentSnapshot,
  PlanningDocumentType,
} from '@software-factory/planning-published-language'

/** @riviere-role command-use-case-input */
export interface WritePlanningDocumentInput {
  readonly epicSlug: string
  readonly docType: PlanningDocumentType
  readonly markdown: string
  readonly expectedRevision: string
  readonly status?: DocumentStatus
  readonly nowIso?: string
}

/** @riviere-role command-use-case-result */
export interface WritePlanningDocumentResult {
  readonly document: PlanningDocumentSnapshot
  readonly detachedThreadIds: readonly string[]
}

/** @riviere-role command-use-case */
export class WritePlanningDocument {
  constructor(private readonly store: PlanningStorePort) {}

  async execute(input: WritePlanningDocumentInput): Promise<WritePlanningDocumentResult> {
    const epic = await this.store.getEpic(input.epicSlug)
    if (epic === null) {
      throw new EpicNotFoundError(input.epicSlug)
    }
    const current = await this.store.readDocument(input.epicSlug, input.docType)
    if (current === null) {
      throw new PlanningDocumentNotFoundError(input.epicSlug, input.docType)
    }
    const nowIso = input.nowIso ?? new Date().toISOString()
    const updated = PlanningDocument.fromSnapshot(current)
      .writeNextRevision({
        markdown: input.markdown,
        expectedRevision: input.expectedRevision,
        ...(input.status === undefined ? {} : { status: input.status }),
        updatedAt: nowIso,
      })
      .toSnapshot()
    const writeResult = await this.store.writeDocument({
      epicSlug: input.epicSlug,
      docType: input.docType,
      markdown: updated.markdown,
      expectedRevision: input.expectedRevision,
      nextRevision: updated.revision,
      status: updated.status,
      updatedAt: nowIso,
    })
    if (writeResult.status === 'conflict') {
      throw new DocumentRevisionConflictError(
        writeResult.expectedRevision,
        writeResult.actualRevision,
      )
    }
    if (writeResult.status === 'not-found') {
      throw new PlanningDocumentNotFoundError(input.epicSlug, input.docType)
    }
    const threads = await this.store.listThreads(input.epicSlug, input.docType)
    const detachedThreadIds: string[] = []
    for (const threadSnapshot of threads) {
      const reconciled = CommentThread.fromSnapshot(threadSnapshot)
        .reconcileWithMarkdown(writeResult.document.markdown, nowIso)
        .toSnapshot()
      if (reconciled.anchorState !== threadSnapshot.anchorState) {
        await this.store.saveThread(reconciled)
      }
      if (reconciled.anchorState === 'detached') {
        detachedThreadIds.push(reconciled.id)
      }
    }
    return { document: writeResult.document, detachedThreadIds }
  }
}
