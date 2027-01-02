import { describe, expect, it } from 'vitest'
import {
  EpicRepository,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  InMemoryPlanningStorageClient,
  NotifyAgentOfDocumentEdits,
} from '../../../index'

describe('NotifyAgentOfDocumentEdits', () => {
  it('returns an agent-notified request for the stage', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())

    const notified = await new NotifyAgentOfDocumentEdits(epics).execute({
      epicSlug: 'software-factory-ux',
      stage: 'prd',
    })

    expect(notified.agentRequests).toStrictEqual([{ job: 'agent-notified', stage: 'prd' }])
  })

  it('stores the agent-notified request on the epic', async () => {
    const storage = new InMemoryPlanningStorageClient()

    await new NotifyAgentOfDocumentEdits(new EpicRepository(storage)).execute({
      epicSlug: 'software-factory-ux',
      stage: 'prd',
    })

    const workspace = await new GetEpicWorkspace(new EpicWorkspaceLoader(storage)).execute({
      epicSlug: 'software-factory-ux',
    })
    expect(workspace.agentRequests).toStrictEqual([{ job: 'agent-notified', stage: 'prd' }])
  })
})
