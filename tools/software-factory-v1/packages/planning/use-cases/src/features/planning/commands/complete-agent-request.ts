import type {
  AgentRequestJob,
  AgentRequestSnapshot,
  PlanningStage,
} from '@software-factory/planning-published-language'
import type { EpicRepository } from '../data-access/planning/epic-repository'

/** @riviere-role command-use-case-input */
export interface CompleteAgentRequestInput {
  readonly epicSlug: string
  readonly job: AgentRequestJob
  readonly stage: PlanningStage
}

/** @riviere-role command-use-case-result */
export interface CompleteAgentRequestResult {
  readonly completed: boolean
  readonly agentRequests: readonly AgentRequestSnapshot[]
}

/** @riviere-role command-use-case */
export class CompleteAgentRequest {
  constructor(private readonly epics: EpicRepository) {}

  async execute(input: CompleteAgentRequestInput): Promise<CompleteAgentRequestResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    const completed = epic.completeAgentRequest({ job: input.job, stage: input.stage })
    if (completed) {
      await this.epics.save(epic)
    }
    return { completed, agentRequests: epic.toAgentRequestSnapshots() }
  }
}
