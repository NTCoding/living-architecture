import type {
  AgentRequestJob,
  AgentRequestSnapshot,
  PlanningStage,
} from '@software-factory/planning-published-language'

/** @riviere-role value-object */
export class AgentRequest {
  declare private readonly brand: 'AgentRequest'

  private constructor(readonly snapshot: AgentRequestSnapshot) {}

  static fromSnapshot(snapshot: AgentRequestSnapshot): AgentRequest {
    return new AgentRequest(snapshot)
  }

  static fromEpicEvent(input: {
    readonly job: AgentRequestJob
    readonly stage: PlanningStage
  }): AgentRequest {
    return new AgentRequest({ job: input.job, stage: input.stage })
  }

  matches(input: { readonly job: AgentRequestJob; readonly stage: PlanningStage }): boolean {
    return this.snapshot.job === input.job && this.snapshot.stage === input.stage
  }

  /** Whether the request asks for the work of a stage, so it ends when the epic leaves the stage. */
  asksForStageWork(): boolean {
    switch (this.snapshot.job) {
      case 'stage-moved':
      case 'answers-sent':
        return true
      case 'comment-raised':
      case 'agent-notified':
        return false
    }
  }

  toSnapshot(): AgentRequestSnapshot {
    return this.snapshot
  }
}
