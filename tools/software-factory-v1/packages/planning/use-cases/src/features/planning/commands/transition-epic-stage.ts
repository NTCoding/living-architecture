import { InvalidStageTransitionError } from '@software-factory/planning-domain-model'
import type { EpicSnapshot, PlanningStage } from '@software-factory/planning-published-language'
import type { EpicRepository } from '../data-access/planning/epic-repository'

/** @riviere-role command-use-case-input */
export interface TransitionEpicStageInput {
  readonly epicSlug: string
  readonly action: 'approve-draft' | 'set-stage' | 'ship'
  readonly targetStage?: PlanningStage
  /** The revision of the stage's document that the person read before approving it. */
  readonly readRevision?: string | undefined
  readonly nowIso?: string
}

/** @riviere-role command-use-case-result */
export interface TransitionEpicStageResult {
  readonly epic: EpicSnapshot
}

/** @riviere-role command-use-case */
export class TransitionEpicStage {
  constructor(private readonly epics: EpicRepository) {}

  async execute(input: TransitionEpicStageInput): Promise<TransitionEpicStageResult> {
    const epic = await this.epics.loadBySlug(input.epicSlug)
    const nowIso = input.nowIso ?? new Date().toISOString()
    if (input.action === 'approve-draft') {
      epic.approveDraft({ readRevision: input.readRevision, nowIso })
      epic.requestAgentWork({ job: 'stage-moved', stage: epic.toSnapshot().stage })
    } else if (input.action === 'ship') {
      epic.ship(nowIso)
    } else {
      if (input.targetStage === undefined) {
        throw new InvalidStageTransitionError('targetStage is required when action is set-stage.')
      }
      epic.transitionTo(input.targetStage, nowIso)
      epic.requestAgentWork({ job: 'stage-moved', stage: epic.toSnapshot().stage })
    }
    await this.epics.save(epic)
    return { epic: epic.toSnapshot() }
  }
}
