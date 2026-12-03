import { describe, expect, it } from 'vitest'
import {
  CompleteAgentRequest,
  EpicRepository,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  InMemoryPlanningStorageClient,
  LinkEpicGithubIssues,
  NotifyAgentOfDocumentEdits,
} from '../../../index'

function setupStack() {
  const storage = new InMemoryPlanningStorageClient()
  return {
    epics: new EpicRepository(storage),
    workspaceLoader: new EpicWorkspaceLoader(storage),
  }
}

describe('NotifyAgentOfDocumentEdits, CompleteAgentRequest, and LinkEpicGithubIssues', () => {
  it('notifies the agent of document edits and exposes requests on the workspace', async () => {
    const { epics, workspaceLoader } = setupStack()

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

  it('completes matching agent requests and ignores absent requests', async () => {
    const { epics } = setupStack()
    await new NotifyAgentOfDocumentEdits(epics).execute({
      epicSlug: 'software-factory-ux',
      stage: 'prd',
    })

    const skipped = await new CompleteAgentRequest(epics).execute({
      epicSlug: 'software-factory-ux',
      job: 'answers-sent',
      stage: 'prd',
    })
    const completed = await new CompleteAgentRequest(epics).execute({
      epicSlug: 'software-factory-ux',
      job: 'agent-notified',
      stage: 'prd',
    })

    expect(skipped.completed).toBe(false)
    expect(skipped.agentRequests).toStrictEqual([{ job: 'agent-notified', stage: 'prd' }])
    expect(completed.completed).toBe(true)
    expect(completed.agentRequests).toStrictEqual([])
  })

  it('links a GitHub milestone and issue numbers onto the epic', async () => {
    const { epics } = setupStack()

    const linkedDefaultTime = await new LinkEpicGithubIssues(epics).execute({
      epicSlug: 'software-factory-ux',
      githubMilestone: 'software-factory-ux',
      githubIssueNumbers: [501, 502],
    })
    const linkedExplicitTime = await new LinkEpicGithubIssues(epics).execute({
      epicSlug: 'software-factory-ux',
      githubMilestone: 'software-factory-ux-v2',
      githubIssueNumbers: [503],
      nowIso: '2026-12-01T10:00:00.000Z',
    })

    expect(linkedDefaultTime.epic.githubMilestone).toBe('software-factory-ux')
    expect(linkedDefaultTime.epic.githubIssueNumbers).toStrictEqual([501, 502])
    expect(linkedExplicitTime.epic.updatedAt).toBe('2026-12-01T10:00:00.000Z')
    expect(linkedExplicitTime.epic.githubIssueNumbers).toStrictEqual([503])
  })
})
