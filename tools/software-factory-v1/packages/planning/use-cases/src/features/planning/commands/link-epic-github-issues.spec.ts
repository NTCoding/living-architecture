import { describe, expect, it } from 'vitest'
import { EpicRepository, InMemoryPlanningStorageClient, LinkEpicGithubIssues } from '../../../index'

describe('LinkEpicGithubIssues', () => {
  it('links a GitHub milestone alongside issue numbers onto the epic', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())

    const linkedDefaultTime = await new LinkEpicGithubIssues(epics).execute({
      epicSlug: 'software-factory-ux',
      githubMilestone: 'software-factory-ux',
      githubIssueNumbers: [501, 502],
    })

    expect(linkedDefaultTime.epic.githubMilestone).toBe('software-factory-ux')
    expect(linkedDefaultTime.epic.githubIssueNumbers).toStrictEqual([501, 502])
  })

  it('stamps updatedAt with explicit nowIso when updating linked GitHub issues', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())

    const linkedExplicitTime = await new LinkEpicGithubIssues(epics).execute({
      epicSlug: 'software-factory-ux',
      githubMilestone: 'software-factory-ux-v2',
      githubIssueNumbers: [503],
      nowIso: '2026-12-01T10:00:00.000Z',
    })

    expect(linkedExplicitTime.epic.updatedAt).toBe('2026-12-01T10:00:00.000Z')
    expect(linkedExplicitTime.epic.githubIssueNumbers).toStrictEqual([503])
  })
})
