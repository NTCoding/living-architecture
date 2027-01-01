import type { AgentEditListQueryModel } from '../../queries/list-agent-edits'
import type { PlanningStorageClient } from './planning-storage-client'

/** @riviere-role query-model-loader */
export class AgentEditListLoader {
  constructor(private readonly storage: PlanningStorageClient) {}

  /** Reads the epics once, because the storage reads all of them even for a single epic. */
  async load(input: { readonly acknowledged?: boolean }): Promise<AgentEditListQueryModel> {
    const records = await this.storage.listEpicRecords()
    const agentEdits = records
      .flatMap((record) => record.agentEdits)
      .filter(
        (edit) => input.acknowledged === undefined || edit.acknowledged === input.acknowledged,
      )
    return { agentEdits }
  }
}
