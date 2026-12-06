import { describe, expect, it } from 'vitest'
import {
  AgentRequestNotFoundError,
  CompleteAgentRequest,
  EpicRepository,
  InMemoryPlanningStorageClient,
  NotifyAgentOfDocumentEdits,
} from '../../../index'

describe('CompleteAgentRequest', () => {
  it('removes a matching pending agent request from the epic', async () => {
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

  it('throws AgentRequestNotFoundError when completing a non-matching request job', async () => {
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

  it('refuses to complete an already completed request twice', async () => {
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
