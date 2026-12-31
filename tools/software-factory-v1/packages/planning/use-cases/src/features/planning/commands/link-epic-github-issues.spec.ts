import { describe, expect, it } from 'vitest'
import { EpicRepository, InMemoryPlanningStorageClient, LinkEpicGithubIssues } from '../../../index'

const MILESTONE_WITH_TWO_ISSUES = {
  epicSlug: 'software-factory-ux',
  githubMilestone: 'software-factory-ux-v2',
  githubIssueNumbers: [501, 502],
} as const

describe('LinkEpicGithubIssues', () => {
  it('links the epic to the GitHub milestone', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())

    const { epic } = await new LinkEpicGithubIssues(epics).execute(MILESTONE_WITH_TWO_ISSUES)

    expect(epic.githubMilestone).toBe('software-factory-ux-v2')
  })

  it('links the epic to the GitHub issues', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())

    const { epic } = await new LinkEpicGithubIssues(epics).execute(MILESTONE_WITH_TWO_ISSUES)

    expect(epic.githubIssueNumbers).toStrictEqual([501, 502])
  })

  it('stamps the epic with the time it is given', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())

    const { epic } = await new LinkEpicGithubIssues(epics).execute({
      ...MILESTONE_WITH_TWO_ISSUES,
      nowIso: '2026-12-01T10:00:00.000Z',
    })

    expect(epic.updatedAt).toBe('2026-12-01T10:00:00.000Z')
  })
})
