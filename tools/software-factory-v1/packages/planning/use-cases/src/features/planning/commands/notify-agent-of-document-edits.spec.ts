import { describe, expect, it } from 'vitest'
import {
  EpicRepository,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  InMemoryPlanningStorageClient,
  NotifyAgentOfDocumentEdits,
} from '../../../index'

describe('NotifyAgentOfDocumentEdits', () => {
  it('records an agent-notified work request visible on the workspace', async () => {
    const storage = new InMemoryPlanningStorageClient()
    const epics = new EpicRepository(storage)
    const workspaceLoader = new EpicWorkspaceLoader(storage)

    const notified = await new NotifyAgentOfDocumentEdits(epics).execute({
      epicSlug: 'software-factory-ux',
      stage: 'prd',
    })
    const workspace = await new GetEpicWorkspace(workspaceLoader).execute({
      epicSlug: 'software-factory-ux',
    })

    expect(notified.agentRequests).toStrictEqual([{ job: 'agent-notified', stage: 'prd' }])
    expect(workspace.agentRequests).toStrictEqual([{ job: 'agent-notified', stage: 'prd' }])
  })
})
