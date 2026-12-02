import { describe, expect, it } from 'vitest'
import type { IssueTrackerPort } from '@software-factory/issue-tracking-domain-model'
import { IssueTrackerUnavailableError } from '@software-factory/issue-tracking-published-language'
import { FixtureIssueTrackerAdapter, GetEpicMilestoneTickets } from '../../../index'

describe('issue-tracking use cases', () => {
  it('joins milestone tickets and computes unassigned tickets', async () => {
    const adapter = new FixtureIssueTrackerAdapter()
    const query = new GetEpicMilestoneTickets(adapter)

    const result = await query.execute({
      epicSlug: 'software-factory-ux',
      githubMilestone: 'software-factory-ux',
      githubIssueNumbers: [501, 502, 503, 504],
      deliveryMarkdown: '### M1: Shell\n\n#### D1.1: Shell (#501)\n',
    })

    expect(result.deliveryPlan).toBe('present')
    expect(result.milestones).toHaveLength(1)
    expect(result.milestones[0]?.mergedCount).toBe(1)
    expect(result.unassignedTickets).toHaveLength(3)
  })

  it('reports a missing delivery plan when the epic has no delivery document', async () => {
    const adapter = new FixtureIssueTrackerAdapter()
    const query = new GetEpicMilestoneTickets(adapter)

    const result = await query.execute({
      epicSlug: 'software-factory-ux',
      githubMilestone: 'software-factory-ux',
      githubIssueNumbers: [501, 502],
    })

    expect(result.deliveryPlan).toBe('missing')
    expect(result.availability.status).toBe('available')
    expect(result.milestones).toStrictEqual([])
    expect(result.unassignedTickets).toHaveLength(4)
  })

  it('queries by issue numbers when no milestone is configured', async () => {
    const adapter = new FixtureIssueTrackerAdapter()
    const query = new GetEpicMilestoneTickets(adapter)

    const openCrs = await adapter.listOpenChangeRequests()
    const result = await query.execute({
      epicSlug: 'pr-architecture-diff-summaries',
      githubIssueNumbers: [425],
      deliveryMarkdown: '### M1: Diff\n\n#### D1.1: Unlinked',
    })

    expect(openCrs).toHaveLength(2)
    expect(result.unassignedTickets).toHaveLength(1)
    expect(result.changeRequests).toHaveLength(1)
  })

  it('degrades gracefully when IssueTrackerUnavailableError is thrown', async () => {
    const offlineTracker: IssueTrackerPort = {
      listTicketsByMilestone: async () => {
        throw new IssueTrackerUnavailableError('gh auth expired')
      },
      listTicketsByNumbers: async () => [],
      listOpenChangeRequests: async () => [],
      listChangeRequestsForTickets: async () => [],
    }

    const result = await new GetEpicMilestoneTickets(offlineTracker).execute({
      epicSlug: 'software-factory-ux',
      githubMilestone: 'software-factory-ux',
      githubIssueNumbers: [501],
      deliveryMarkdown: '### M1: Shell\n\n#### D1.1: Shell (#501)\n',
    })

    expect(result.availability.status).toBe('unavailable')
    expect(result.milestones[0]?.totalCount).toBe(1)
  })

  it('degrades gracefully with no delivery plan and no tickets', async () => {
    const offlineTracker: IssueTrackerPort = {
      listTicketsByMilestone: async () => {
        throw new IssueTrackerUnavailableError('gh auth expired')
      },
      listTicketsByNumbers: async () => {
        throw new IssueTrackerUnavailableError('gh auth expired')
      },
      listOpenChangeRequests: async () => [],
      listChangeRequestsForTickets: async () => [],
    }

    const result = await new GetEpicMilestoneTickets(offlineTracker).execute({
      epicSlug: 'software-factory-ux',
      githubIssueNumbers: [],
    })

    expect(result.deliveryPlan).toBe('missing')
    expect(result.milestones).toStrictEqual([])
  })

  it('rethrows unexpected non-tracker errors', async () => {
    class UnexpectedTrackerFailure extends Error {
      constructor() {
        super('unexpected failure')
        this.name = 'UnexpectedTrackerFailure'
      }
    }
    const brokenTracker: IssueTrackerPort = {
      listTicketsByMilestone: async () => {
        throw new UnexpectedTrackerFailure()
      },
      listTicketsByNumbers: async () => [],
      listOpenChangeRequests: async () => [],
      listChangeRequestsForTickets: async () => [],
    }

    await expect(
      new GetEpicMilestoneTickets(brokenTracker).execute({
        epicSlug: 'software-factory-ux',
        githubMilestone: 'software-factory-ux',
        githubIssueNumbers: [501],
        deliveryMarkdown: '',
      }),
    ).rejects.toThrow('unexpected failure')
  })
})
