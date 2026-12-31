import type { AgentLastSeenLoader } from '../data-access/planning/agent-last-seen-loader'

/** @riviere-role query-model-use-case-input */
export interface GetAgentLastSeenInput {
  readonly recordFilePath: string
}

/** @riviere-role query-model */
export interface AgentLastSeenQueryModel {
  readonly lastSeenAt: string | null
}

/** @riviere-role query-model-use-case */
export class GetAgentLastSeen {
  constructor(private readonly loader: AgentLastSeenLoader) {}

  execute(input: GetAgentLastSeenInput): Promise<AgentLastSeenQueryModel> {
    return this.loader.load(input.recordFilePath)
  }
}
