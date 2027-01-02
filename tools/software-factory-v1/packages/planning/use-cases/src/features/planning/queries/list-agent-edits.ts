import type { AgentEditNoticeSnapshot } from '@software-factory/planning-published-language'
import type { AgentEditListLoader } from '../data-access/planning/agent-edit-list-loader'

/** @riviere-role query-model-use-case-input */
export interface ListAgentEditsInput {
  readonly acknowledged?: boolean
}

/** @riviere-role query-model */
export interface AgentEditListQueryModel {
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
}

/** @riviere-role query-model-use-case */
export class ListAgentEdits {
  constructor(private readonly loader: AgentEditListLoader) {}

  execute(input: ListAgentEditsInput): Promise<AgentEditListQueryModel> {
    return this.loader.load(input)
  }
}
