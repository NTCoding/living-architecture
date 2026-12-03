import type {
  AgentRequestSnapshot,
  PlanningStage,
} from '@software-factory/planning-published-language'
import type { EpicRepository } from '../data-access/planning/epic-repository'

/** @riviere-role command-use-case-input */
export interface NotifyAgentOfDocumentEditsInput {
  readonly epicSlug: string
  readonly stage: PlanningStage
}

/** @riviere-role command-use-case-result */
export interface NotifyAgentOfDocumentEditsResult {
  readonly agentRequests: readonly AgentRequestSnapshot[]
}

/** @riviere-role command-use-case */
export class NotifyAgentOfDocumentEdits {
  constructor(private readonly epics: EpicRepository) {}

  async execute(
    input: NotifyAgentOfDocumentEditsInput,
  ): Promise<NotifyAgentOfDocumentEditsResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    epic.requestAgentWork({ job: 'agent-notified', stage: input.stage })
    await this.epics.save(epic)
    return { agentRequests: epic.toAgentRequestSnapshots() }
  }
}
