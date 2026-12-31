import type { PlanningDocumentType } from '@software-factory/planning-published-language'
import type { PlanningDocumentQueryModel } from '../../queries/read-planning-document'
import { EpicNotFoundError } from './epic-not-found-error'
import { PlanningDocumentMissingError } from './planning-document-missing-error'
import type { PlanningStorageClient } from './planning-storage-client'

/** @riviere-role query-model-loader */
export class PlanningDocumentLoader {
  constructor(private readonly storage: PlanningStorageClient) {}

  async load(epicSlug: string, docType: PlanningDocumentType): Promise<PlanningDocumentQueryModel> {
    const record = await this.storage.getEpicRecord(epicSlug)
    if (record === null) {
      throw new EpicNotFoundError(epicSlug)
    }
    const document = record.documents.find((doc) => doc.docType === docType)
    if (document === undefined) {
      throw new PlanningDocumentMissingError(epicSlug, docType)
    }
    return {
      document,
      threads: record.threads.filter((thread) => thread.docType === docType),
      agentEdits: record.agentEdits.filter((edit) => edit.docType === docType),
    }
  }
}
