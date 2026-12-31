import { describe, expect, it } from 'vitest'
import {
  AgentRequestNotFoundError,
  CompleteAgentRequest,
  EpicRepository,
  InMemoryPlanningStorageClient,
  NotifyAgentOfDocumentEdits,
} from '../../../index'

describe('CompleteAgentRequest', () => {
  it('removes the request from the epic', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())
    await new NotifyAgentOfDocumentEdits(epics).execute({
      epicSlug: 'software-factory-ux',
      stage: 'prd',
    })

    const completed = await new CompleteAgentRequest(epics).execute({
      epicSlug: 'software-factory-ux',
      job: 'agent-notified',
      stage: 'prd',
    })

    expect(completed.agentRequests).toStrictEqual([])
  })

  it('throws AgentRequestNotFoundError for a job the epic has no request for', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())
    await new NotifyAgentOfDocumentEdits(epics).execute({
      epicSlug: 'software-factory-ux',
      stage: 'prd',
    })

    await expect(
      new CompleteAgentRequest(epics).execute({
        epicSlug: 'software-factory-ux',
        job: 'answers-sent',
        stage: 'prd',
      }),
    ).rejects.toThrow(AgentRequestNotFoundError)
  })

  it('throws AgentRequestNotFoundError for a request that is already completed', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())
    await new NotifyAgentOfDocumentEdits(epics).execute({
      epicSlug: 'software-factory-ux',
      stage: 'prd',
    })
    await new CompleteAgentRequest(epics).execute({
      epicSlug: 'software-factory-ux',
      job: 'agent-notified',
      stage: 'prd',
    })

    await expect(
      new CompleteAgentRequest(epics).execute({
        epicSlug: 'software-factory-ux',
        job: 'agent-notified',
        stage: 'prd',
      }),
    ).rejects.toThrow(AgentRequestNotFoundError)
  })
})
