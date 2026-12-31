import type { AgentRequestSnapshot } from '@software-factory/planning-published-language'
import { AgentRequest } from './agent-request'

/**
 * @riviere-role value-object
 * The work one epic waits on the agent for, with each piece of work in it once.
 */
export class AgentRequestCollection {
  declare private readonly brand: 'AgentRequestCollection'

  private constructor(private readonly requests: readonly AgentRequest[]) {}

  static fromSnapshots(snapshots: readonly AgentRequestSnapshot[]): AgentRequestCollection {
    return new AgentRequestCollection(
      snapshots.map((snapshot) => AgentRequest.fromSnapshot(snapshot)),
    )
  }

  includes(work: AgentRequestSnapshot): boolean {
    return this.requests.some((request) => request.matches(work))
  }

  with(work: AgentRequestSnapshot): AgentRequestCollection {
    return this.includes(work)
      ? this
      : new AgentRequestCollection([...this.requests, AgentRequest.fromEpicEvent(work)])
  }

  without(work: AgentRequestSnapshot): AgentRequestCollection {
    return new AgentRequestCollection(this.requests.filter((request) => !request.matches(work)))
  }

  withoutStageWork(): AgentRequestCollection {
    return new AgentRequestCollection(
      this.requests.filter((request) => !request.asksForStageWork()),
    )
  }

  toSnapshots(): readonly AgentRequestSnapshot[] {
    return this.requests.map((request) => request.toSnapshot())
  }
}
