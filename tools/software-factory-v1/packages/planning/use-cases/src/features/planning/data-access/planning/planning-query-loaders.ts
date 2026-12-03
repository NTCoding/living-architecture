import { PlanningProgress } from '@software-factory/planning-domain-model'
import {
  PLANNING_DOCUMENT_TYPES,
  type ArchiveState,
  type PlanningDocumentSnapshot,
  type PlanningDocumentType,
  type PlanningStage,
  type ThreadStatus,
} from '@software-factory/planning-published-language'
import type {
  PlanningStorageClient,
  StoredEpicRecord,
} from '../../../../infra/external-clients/planning-storage/planning-storage-client'
import type {
  CommentThreadListQueryModel,
  EpicListQueryModel,
  EpicWorkspaceLoadResult,
  PlanningDocumentQueryModel,
} from '../../queries/planning-query-models'
import { EpicNotFoundError } from './epic-not-found-error'
import { PlanningDocumentMissingError } from './planning-document-missing-error'

const ACTIVE_DOC_BY_STAGE: Readonly<Record<PlanningStage, PlanningDocumentType>> = {
  'problem-definition': 'problem-definition',
  'solution-exploration': 'solution-exploration',
  prd: 'prd',
  architecture: 'architecture',
  dogfooding: 'dogfooding',
  'delivery-planning': 'delivery',
  'task-creation': 'delivery',
  'planning-complete': 'delivery',
}

function toSummary(record: StoredEpicRecord): EpicListQueryModel['epics'][number] {
  const phase = PlanningProgress.fromSnapshots({
    stage: record.epic.stage,
    documents: record.documents,
    questions: record.questions,
  }).phase()
  return {
    slug: record.epic.slug,
    code: record.epic.code,
    title: record.epic.title,
    summary: record.epic.summary,
    stage: record.epic.stage,
    ...(phase === undefined ? {} : { phase }),
    archiveState: record.epic.archiveState,
    openThreadCount: record.threads.filter((thread) => thread.status === 'open').length,
    unreadAgentEditCount: record.agentEdits.filter((edit) => !edit.acknowledged).length,
    activeDocType: ACTIVE_DOC_BY_STAGE[record.epic.stage],
    ...(record.epic.githubMilestone === undefined
      ? {}
      : { githubMilestone: record.epic.githubMilestone }),
    githubIssueNumbers: record.epic.githubIssueNumbers,
    updatedAt: record.epic.updatedAt,
  }
}

/** @riviere-role query-model-loader */
export class EpicListLoader {
  constructor(private readonly storage: PlanningStorageClient) {}

  async load(archiveState?: ArchiveState): Promise<EpicListQueryModel> {
    const records = await this.storage.listEpicRecords()
    const filtered =
      archiveState === undefined
        ? records
        : records.filter((record) => record.epic.archiveState === archiveState)
    return {
      epics: filtered.map((record) => toSummary(record)),
    }
  }
}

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

/** @riviere-role query-model-loader */
export class CommentThreadListLoader {
  constructor(private readonly storage: PlanningStorageClient) {}

  async load(input: {
    readonly epicSlug?: string
    readonly docType?: PlanningDocumentType
    readonly status?: ThreadStatus
  }): Promise<CommentThreadListQueryModel> {
    const allRecords = await this.storage.listEpicRecords()
    const matchingRecords =
      input.epicSlug === undefined
        ? allRecords
        : allRecords.filter((record) => record.epic.slug === input.epicSlug)
    const threads = matchingRecords
      .flatMap((record) => record.threads)
      .filter((thread) => input.docType === undefined || thread.docType === input.docType)
      .filter((thread) => input.status === undefined || thread.status === input.status)
    return { threads }
  }
}
