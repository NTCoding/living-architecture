import type {
  AgentRequestJob,
  AgentRequestSnapshot,
  PlanningStage,
} from '@software-factory/planning-published-language'
import { AgentRequestNotFoundError } from '../data-access/planning/agent-request-not-found-error'
import type { EpicRepository } from '../data-access/planning/epic-repository'

/** @riviere-role command-use-case-input */
export interface CompleteAgentRequestInput {
  readonly epicSlug: string
  readonly job: AgentRequestJob
  readonly stage: PlanningStage
}

/** @riviere-role command-use-case-result */
export interface CompleteAgentRequestResult {
  readonly agentRequests: readonly AgentRequestSnapshot[]
}

/**
 * @riviere-role command-use-case
 * @riviere-role-justification Completing a request an epic is not waiting on is the agent reporting work it did not queue, so the epic answers with the request it has instead of accepting a second completion.
 */
export class CompleteAgentRequest {
  constructor(private readonly epics: EpicRepository) {}

  async execute(input: CompleteAgentRequestInput): Promise<CompleteAgentRequestResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    const completed = epic.completeAgentRequest({ job: input.job, stage: input.stage })
    if (!completed) {
      throw new AgentRequestNotFoundError(input.epicSlug, input.job, input.stage)
    }
    await this.epics.save(epic)
    return { agentRequests: epic.toAgentRequestSnapshots() }
  }
}
