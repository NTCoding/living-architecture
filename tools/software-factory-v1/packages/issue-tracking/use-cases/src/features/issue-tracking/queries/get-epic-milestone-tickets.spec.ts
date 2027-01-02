import type { PlannedMilestone } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import {
  createCanonicalIssueFixtures,
  GetEpicMilestoneTickets,
  GitHubCliClient,
  GitHubCliIssueTrackerLoader,
  StandInGh,
  type GitHubCommandRunner,
} from '../../../index'

const HASHES_MILESTONE: PlannedMilestone = {
  code: 'M1',
  title: 'Hashes',
  deliverables: [
    {
      milestoneCode: 'M1',
      code: 'D1.1',
      title: 'Hash the source files of a package',
      markdown: '#### D1.1: Hash the source files of a package (#511)',
      acceptanceCriteria: [],
      dependsOn: [],
      issueNumber: 511,
    },
  ],
}

const MODEL_MILESTONE: PlannedMilestone = {
  code: 'M1',
  title: 'The model',
  deliverables: [
    {
      milestoneCode: 'M1',
      code: 'D1.1',
      title: 'Introduce the approved extraction model',
      markdown: '#### D1.1: Introduce the approved extraction model (#405)',
      acceptanceCriteria: [],
      dependsOn: [],
      issueNumber: 405,
    },
  ],
}

class UnexpectedTrackerFailure extends Error {
  constructor() {
    super('unexpected failure')
    this.name = 'UnexpectedTrackerFailure'
  }
}

function ticketsReadThrough(gh: GitHubCommandRunner): GetEpicMilestoneTickets {
  return new GetEpicMilestoneTickets(new GitHubCliIssueTrackerLoader(new GitHubCliClient(gh)))
}

function ticketsOfTheSandbox(): GetEpicMilestoneTickets {
  return ticketsReadThrough(StandInGh.fromRecords(createCanonicalIssueFixtures()))
}

const loggedOutGh: GitHubCommandRunner = {
  runGhCommand: async () => ({ exitCode: 4, stdout: '', stderr: 'gh auth expired' }),
}

describe('GetEpicMilestoneTickets', () => {
  it('groups the tickets of a milestone by the deliverables of the plan', async () => {
    const result = await ticketsOfTheSandbox().execute({
      epicSlug: 'riviere-extraction-workflows-v1',
      githubMilestone: 'riviere-extraction-workflows-v1',
      githubIssueNumbers: [405, 407],
      plannedMilestones: [MODEL_MILESTONE],
    })

    expect(result.deliveryPlan).toBe('present')
    expect(result.milestones[0]?.deliverables[0]?.ticket?.number).toBe(405)
    expect(result.milestones[0]?.mergedCount).toBe(1)
  })

  it('lists the tickets of the milestone that the plan does not mention', async () => {
    const result = await ticketsOfTheSandbox().execute({
      epicSlug: 'role-check-incremental-cache',
      githubMilestone: 'role-check-incremental-cache',
      githubIssueNumbers: [511, 512, 513, 514, 515, 516],
      plannedMilestones: [HASHES_MILESTONE],
    })

    expect(result.unassignedTickets.map((ticket) => ticket.number)).toStrictEqual([
      512, 513, 514, 515, 516,
    ])
  })

  it('reports a missing delivery plan when the epic has none', async () => {
    const result = await ticketsOfTheSandbox().execute({
      epicSlug: 'role-check-incremental-cache',
      githubMilestone: 'role-check-incremental-cache',
      githubIssueNumbers: [511, 512],
    })

    expect(result.deliveryPlan).toBe('missing')
    expect(result.milestones).toStrictEqual([])
    expect(result.unassignedTickets).toHaveLength(6)
  })

  it('reads the tickets by number when the epic has no milestone', async () => {
    const result = await ticketsOfTheSandbox().execute({
      epicSlug: 'pr-architecture-diff-summaries',
      githubIssueNumbers: [425],
      plannedMilestones: [],
    })

    expect(result.unassignedTickets.map((ticket) => ticket.number)).toStrictEqual([425])
    expect(result.changeRequests.map((request) => request.number)).toStrictEqual([433])
  })

  it('still shows the plan when GitHub cannot be read', async () => {
    const result = await ticketsReadThrough(loggedOutGh).execute({
      epicSlug: 'role-check-incremental-cache',
      githubMilestone: 'role-check-incremental-cache',
      githubIssueNumbers: [511],
      plannedMilestones: [HASHES_MILESTONE],
    })

    expect(result.availability).toStrictEqual({
      status: 'unavailable',
      reason: expect.stringContaining('gh auth expired'),
    })
    expect(result.milestones[0]?.deliverables[0]?.ticketNumber).toBe(511)
  })

  it('passes on a failure that is not about reaching GitHub', async () => {
    const brokenGh: GitHubCommandRunner = {
      runGhCommand: async () => {
        throw new UnexpectedTrackerFailure()
      },
    }

    await expect(
      ticketsReadThrough(brokenGh).execute({
        epicSlug: 'role-check-incremental-cache',
        githubMilestone: 'role-check-incremental-cache',
        githubIssueNumbers: [511],
      }),
    ).rejects.toThrow(UnexpectedTrackerFailure)
  })
})
