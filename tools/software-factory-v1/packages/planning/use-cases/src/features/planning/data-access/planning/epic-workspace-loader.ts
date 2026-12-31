import {
  PLANNING_DOCUMENT_TYPES,
  type PlanningDocumentSnapshot,
} from '@software-factory/planning-published-language'
import type { EpicWorkspaceLoadResult } from '../../queries/get-epic-workspace'
import { EpicNotFoundError } from './epic-not-found-error'
import type { PlanningStorageClient } from './planning-storage-client'

/** @riviere-role query-model-loader */
export class EpicWorkspaceLoader {
  constructor(private readonly storage: PlanningStorageClient) {}

  async load(epicSlug: string): Promise<EpicWorkspaceLoadResult> {
    const record = await this.storage.getEpicRecord(epicSlug)
    if (record === null) {
      throw new EpicNotFoundError(epicSlug)
    }
    const orderedDocs = PLANNING_DOCUMENT_TYPES.map((docType) =>
      record.documents.find((doc) => doc.docType === docType),
    ).filter((doc): doc is PlanningDocumentSnapshot => doc !== undefined)
    return {
      epic: record.epic,
      documents: orderedDocs,
      threads: record.threads,
      agentEdits: record.agentEdits,
      questions: record.questions,
      agentRequests: record.agentRequests,
    }
  }
}
