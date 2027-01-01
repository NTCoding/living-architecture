import type { PlanningStagePhase } from './planning-stage'

/**
 * What a stage can need from the person.
 * @riviere-role published-language-enumeration
 */
export const PLANNING_REQUESTS = ['questions', 'review'] as const

/** @riviere-role published-language-enumeration-type */
export type PlanningRequest = (typeof PLANNING_REQUESTS)[number]

/**
 * What a page calls each request.
 * @riviere-role published-language-enumeration
 */
export const PLANNING_REQUEST_NAMES: Readonly<Record<PlanningRequest, string>> = {
  questions: 'Questions for you',
  review: 'Ready for your review',
}

/**
 * Whose turn it is in a stage: the agent prepares it, or the person has to do something.
 * @riviere-role value-object
 */
export class PlanningStagePhaseReading {
  declare private readonly brand: 'PlanningStagePhaseReading'

  private constructor(private readonly phase: PlanningStagePhase | undefined) {}

  /** A stage without a phase is not the current one, or the epic has passed the last stage. */
  static fromPhase(phase: PlanningStagePhase | undefined): PlanningStagePhaseReading {
    return new PlanningStagePhaseReading(phase)
  }

  requestToPerson(): PlanningRequest | undefined {
    if (this.phase === undefined) {
      return undefined
    }
    if (this.phase.status === 'drafting') {
      return 'review'
    }
    return this.phase.waitingOn === 'you' ? 'questions' : undefined
  }
}
