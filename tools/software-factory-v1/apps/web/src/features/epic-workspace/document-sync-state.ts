import type { PlanningStageRailRow } from '@software-factory/planning-published-language'
import type { AgentSyncState } from '../../design-system/primitives'
import type { FactoryEpicWorkspaceData } from '../../runtime/factory-client'

/**
 * @riviere-role ui-component
 * What the crown header's sync control says about the document in front of the reader: unsent edits
 * come first, then a request the agent has already been given, and only then a document the agent
 * has seen.
 */
export function resolveDocumentSyncState(input: {
  readonly hasUnnotifiedEdits: boolean
  readonly workspace: FactoryEpicWorkspaceData
  readonly selectedRailRow: PlanningStageRailRow | undefined
  readonly agentIsAbsent: boolean
}): AgentSyncState {
  if (input.hasUnnotifiedEdits) {
    return 'desynced'
  }
  const stage = input.selectedRailRow?.stage
  if (
    stage !== undefined &&
    input.workspace.agentRequests.some(
      (request) => request.job === 'agent-notified' && request.stage === stage,
    )
  ) {
    return input.agentIsAbsent ? 'waiting-for-agent' : 'notified'
  }
  return 'synced'
}
