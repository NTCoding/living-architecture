import { describe, expect, it } from 'vitest'
import { IssueTrackerUnavailableError } from '@software-factory/issue-tracking-published-language'
import {
  FixtureIssueTrackerLoader,
  GetEpicMilestoneTickets,
  type IssueTrackerReader,
} from '../../../index'

class UnexpectedTrackerFailure extends Error {
  constructor() {
    super('unexpected failure')
    this.name = 'UnexpectedTrackerFailure'
  }
}

describe('GetEpicMilestoneTickets', () => {
  it('joins milestone deliverables with tracked tickets into milestone groups', async () => {
    const result = await new GetEpicMilestoneTickets(new FixtureIssueTrackerLoader()).execute({
      epicSlug: 'software-factory-ux',
      githubMilestone: 'software-factory-ux',
      githubIssueNumbers: [501, 502, 503, 504],
      deliveryMarkdown: '### M1: Shell\n\n#### D1.1: Shell (#501)\n',
    })

    expect(result.deliveryPlan).toBe('present')
    expect(result.milestones).toHaveLength(1)
    expect(result.milestones[0]?.mergedCount).toBe(1)
  })

  it('collects milestone tickets omitted from the delivery plan into unassignedTickets', async () => {
    const result = await new GetEpicMilestoneTickets(new FixtureIssueTrackerLoader()).execute({
      epicSlug: 'software-factory-ux',
      githubMilestone: 'software-factory-ux',
      githubIssueNumbers: [501, 502, 503, 504],
      deliveryMarkdown: '### M1: Shell\n\n#### D1.1: Shell (#501)\n',
    })

    expect(result.unassignedTickets).toHaveLength(3)
  })

  it('reports a missing delivery plan when the epic has no delivery document', async () => {
    const result = await new GetEpicMilestoneTickets(new FixtureIssueTrackerLoader()).execute({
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
    const result = await new GetEpicMilestoneTickets(new FixtureIssueTrackerLoader()).execute({
      epicSlug: 'pr-architecture-diff-summaries',
      githubIssueNumbers: [425],
      deliveryMarkdown: '### M1: Diff\n\n#### D1.1: Unlinked',
    })

    expect(result.unassignedTickets).toHaveLength(1)
    expect(result.changeRequests).toHaveLength(1)
  })

  it('degrades to unavailable availability while preserving milestone structure when the tracker throws IssueTrackerUnavailableError', async () => {
    const offlineTracker: IssueTrackerReader = {
      loadTicketsByMilestone: async () => {
        throw new IssueTrackerUnavailableError('gh auth expired')
      },
      loadTicketsByNumbers: async () => ({ tickets: [] }),
      loadOpenChangeRequests: async () => ({ changeRequests: [] }),
      loadChangeRequestsForTickets: async () => ({ changeRequests: [] }),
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

  it('returns empty milestones on IssueTrackerUnavailableError when no delivery plan exists', async () => {
    const offlineTracker: IssueTrackerReader = {
      loadTicketsByMilestone: async () => {
        throw new IssueTrackerUnavailableError('gh auth expired')
      },
      loadTicketsByNumbers: async () => {
        throw new IssueTrackerUnavailableError('gh auth expired')
      },
      loadOpenChangeRequests: async () => ({ changeRequests: [] }),
      loadChangeRequestsForTickets: async () => ({ changeRequests: [] }),
    }

    const result = await new GetEpicMilestoneTickets(offlineTracker).execute({
      epicSlug: 'software-factory-ux',
      githubIssueNumbers: [],
    })

    expect(result.deliveryPlan).toBe('missing')
    expect(result.milestones).toStrictEqual([])
  })

  it('rethrows unexpected non-tracker errors', async () => {
    const brokenTracker: IssueTrackerReader = {
      loadTicketsByMilestone: async () => {
        throw new UnexpectedTrackerFailure()
      },
      loadTicketsByNumbers: async () => ({ tickets: [] }),
      loadOpenChangeRequests: async () => ({ changeRequests: [] }),
      loadChangeRequestsForTickets: async () => ({ changeRequests: [] }),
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
