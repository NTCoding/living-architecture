import {
  DOCUMENT_STATUSES,
  PLANNING_STAGES,
  type DocumentStatus,
  type PlanningStage,
} from '@software-factory/planning-published-language'

const MERGED_STAGE_NAMES: Readonly<Record<string, PlanningStage>> = {
  'prd-drafting': 'prd',
  'prd-approval': 'prd',
  'architecture-drafting': 'architecture',
  'architecture-approval': 'architecture',
}

const MERGED_DOCUMENT_STATUSES: Readonly<Record<string, DocumentStatus>> = {
  'in-review': 'draft',
}

/**
 * @riviere-role external-client-service
 * Artefacts written while drafting and approval were two stages name stages this workflow merged
 * into one. They still load, so an epic on disk is never lost to the merge.
 */
export function readStoredPlanningStage(rawStage: string): PlanningStage | undefined {
  const stage = PLANNING_STAGES.find((candidate) => candidate === rawStage)
  if (stage !== undefined) {
    return stage
  }
  return MERGED_STAGE_NAMES[rawStage]
}

/** @riviere-role external-client-service */
export function readStoredDocumentStatus(rawStatus: string): DocumentStatus | undefined {
  const status = DOCUMENT_STATUSES.find((candidate) => candidate === rawStatus)
  if (status !== undefined) {
    return status
  }
  return MERGED_DOCUMENT_STATUSES[rawStatus]
}
