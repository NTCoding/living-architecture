import {
  DocumentRevision,
  type DocumentStatus,
  type PlanningDocumentSnapshot,
  type PlanningDocumentType,
} from '@software-factory/planning-published-language'
import { DocumentRevisionConflictError } from './planning-errors'
import { PlanningDocumentMarkdown } from './planning-document-markdown'

const DOCUMENT_TITLES: Readonly<Record<PlanningDocumentType, string>> = {
  'problem-definition': 'Problem Definition',
  'solution-exploration': 'Solution Exploration',
  prd: 'Product Requirements Document',
  architecture: 'Technical Architecture',
  dogfooding: 'Dogfooding Plan',
  delivery: 'Delivery Plan',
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

  approve(updatedAt: string): PlanningDocument {
    return new PlanningDocument({ ...this.snapshot, status: 'approved', updatedAt })
  }

  toSnapshot(): PlanningDocumentSnapshot {
    return this.snapshot
  }
}
