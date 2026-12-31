import {
  DocumentRevision,
  type DocumentStatus,
  type PlanningDocumentSnapshot,
  type PlanningDocumentType,
} from '@software-factory/planning-published-language'
import { PlanningDocumentMarkdown } from './planning-document-markdown'

const DOCUMENT_TITLES: Readonly<Record<PlanningDocumentType, string>> = {
  'problem-definition': 'Problem Definition',
  'solution-exploration': 'Solution Exploration',
  prd: 'Product Requirements Document',
  architecture: 'Technical Architecture',
  dogfooding: 'Dogfooding Plan',
  delivery: 'Delivery Plan',
}

/** @riviere-role domain-error */
export class DocumentRevisionConflictError extends Error {
  constructor(
    readonly expectedRevision: string,
    readonly actualRevision: string,
  ) {
    super(`Document revision conflict: expected '${expectedRevision}', actual '${actualRevision}'.`)
    this.name = 'DocumentRevisionConflictError'
  }
}

/** @riviere-role domain-error */
export class PlanningDocumentNotFoundError extends Error {
  constructor(slug: string, docType: string) {
    super(`Planning document '${docType}' for epic '${slug}' was not found.`)
    this.name = 'PlanningDocumentNotFoundError'
  }
}

/** @riviere-role domain-error */
export class DocumentNotDraftableError extends Error {
  constructor(
    readonly docType: string,
    readonly status: string,
  ) {
    super(`The '${docType}' document is ${status}, so it cannot be written as a draft again.`)
    this.name = 'DocumentNotDraftableError'
  }
}

/** @riviere-role domain-error */
export class DocumentChangedSinceReadError extends Error {
  constructor(readonly docType: PlanningDocumentType) {
    super(
      `The ${DOCUMENT_TITLES[docType]} changed after you opened it. Read the new version, then approve it.`,
    )
    this.name = 'DocumentChangedSinceReadError'
  }
}

/** @riviere-role value-object */
export class PlanningDocument {
  declare private readonly brand: 'PlanningDocument'

  private constructor(readonly snapshot: PlanningDocumentSnapshot) {}

  static fromSnapshot(snapshot: PlanningDocumentSnapshot): PlanningDocument {
    return new PlanningDocument(snapshot)
  }

  static fromNewEpic(input: {
    readonly epicSlug: string
    readonly docType: PlanningDocumentType
    readonly title: string
    readonly summary: string
    readonly nowIso: string
  }): PlanningDocument {
    return PlanningDocument.fromMarkdown({
      epicSlug: input.epicSlug,
      docType: input.docType,
      markdown: '',
      status: 'missing',
      updatedAt: input.nowIso,
    })
  }

  static fromMarkdown(input: {
    readonly epicSlug: string
    readonly docType: PlanningDocumentType
    readonly markdown: string
    readonly status: DocumentStatus
    readonly updatedAt: string
  }): PlanningDocument {
    const revision = DocumentRevision.fromContent(input.markdown).toString()
    return new PlanningDocument({
      epicSlug: input.epicSlug,
      docType: input.docType,
      title: DOCUMENT_TITLES[input.docType],
      markdown: input.markdown,
      revision,
      status: input.status,
      updatedAt: input.updatedAt,
    })
  }

  get docType(): PlanningDocumentType {
    return this.snapshot.docType
  }

  isWritten(): boolean {
    return this.snapshot.status !== 'missing'
  }

  writeNextRevision(input: {
    readonly markdown: string
    readonly expectedRevision: string
    readonly status?: DocumentStatus
    readonly updatedAt: string
  }): PlanningDocument {
    if (input.expectedRevision !== this.snapshot.revision) {
      throw new DocumentRevisionConflictError(input.expectedRevision, this.snapshot.revision)
    }
    const markdown = PlanningDocumentMarkdown.fromText(input.markdown).toString()
    const nextRevision = DocumentRevision.fromContent(markdown).toString()
    return new PlanningDocument({
      ...this.snapshot,
      markdown,
      revision: nextRevision,
      status: input.status ?? this.snapshot.status,
      updatedAt: input.updatedAt,
    })
  }

  approve(input: {
    readonly readRevision: string | undefined
    readonly updatedAt: string
  }): PlanningDocument {
    if (input.readRevision !== this.snapshot.revision) {
      throw new DocumentChangedSinceReadError(this.snapshot.docType)
    }
    return new PlanningDocument({
      ...this.snapshot,
      status: 'approved',
      updatedAt: input.updatedAt,
    })
  }

  toSnapshot(): PlanningDocumentSnapshot {
    return this.snapshot
  }
}
