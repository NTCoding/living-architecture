import type {
  PlanningDocumentSnapshot,
  PlanningStage,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import type { ApprovedArtefact } from './stage-writing'

/**
 * The documents the person approved before this stage, in the order the stages wrote them. The
 * agent reads them as they stand, because the draft this stage writes has to agree with what was
 * already agreed, and the first attempt it made is its own read of them rather than a substitute.
 */
export function approvedArtefactsBefore(input: {
  readonly stage: PlanningStage
  readonly stageRail: readonly PlanningStageRailRow[]
  readonly documents: readonly PlanningDocumentSnapshot[]
}): readonly ApprovedArtefact[] {
  const current = input.stageRail.find((row) => row.stage === input.stage)
  if (current === undefined) {
    return []
  }
  return input.stageRail
    .filter((row) => row.ordinal < current.ordinal)
    .flatMap((row) => approvedArtefactOf(row.documentType, input.documents))
}

function approvedArtefactOf(
  documentType: PlanningStageRailRow['documentType'],
  documents: readonly PlanningDocumentSnapshot[],
): readonly ApprovedArtefact[] {
  if (documentType === undefined) {
    return []
  }
  const document = documents.find((candidate) => candidate.docType === documentType)
  if (document?.status !== 'approved') {
    return []
  }
  return [{ documentType, markdown: document.markdown }]
}
