import {
  Epic,
  EpicNotFoundError,
  InvalidStageTransitionError,
  type PlanningStorePort,
} from '@software-factory/planning-domain-model'
import type { EpicSnapshot, PlanningStage } from '@software-factory/planning-published-language'

/** @riviere-role command-use-case-input */
export interface TransitionEpicStageInput {
  readonly epicSlug: string
  readonly action: 'approve-current' | 'set-stage' | 'ship'
  readonly targetStage?: PlanningStage
  readonly nowIso?: string
}

/** @riviere-role command-use-case-result */
export interface TransitionEpicStageResult {
  readonly epic: EpicSnapshot
}

/** @riviere-role command-use-case */
export class TransitionEpicStage {
  constructor(private readonly store: PlanningStorePort) {}

  async execute(input: TransitionEpicStageInput): Promise<TransitionEpicStageResult> {
    const current = await this.store.getEpic(input.epicSlug)
    if (current === null) {
      throw new EpicNotFoundError(input.epicSlug)
    }
    const nowIso = input.nowIso ?? new Date().toISOString()
    const epic = Epic.fromSnapshot(current)
    if (input.action === 'approve-current') {
      epic.approveCurrentStage(nowIso)
    } else if (input.action === 'ship') {
      epic.ship(nowIso)
    } else {
      if (input.targetStage === undefined) {
        throw new InvalidStageTransitionError('targetStage is required when action is set-stage.')
      }
      epic.transitionTo(input.targetStage, nowIso)
    }
    const updated = epic.toSnapshot()
    await this.store.saveEpic(updated)
    return { epic: updated }
  }
}
