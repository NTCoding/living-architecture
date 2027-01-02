import {
  IssueTrackerUnavailableError,
  type TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { EpicSummary } from '@software-factory/planning-published-language'
import { describe, expect, it, vi } from 'vitest'
import type { TicketsToBuildSources } from '../../queries/tickets-to-build-sources'
import { TicketsToBuildLoader } from './tickets-to-build-loader'

const EPIC: EpicSummary = {
  slug: 'phase-13',
  code: 'EP-13',
  title: 'Phase 13',
  summary: 'Rebuild an extracted graph.',
  stage: 'planning-complete',
  archiveState: 'active',
  openThreadCount: 0,
  unreadAgentEditCount: 0,
  activeDocType: 'prd',
  githubIssueNumbers: [501],
  updatedAt: '2026-11-30T09:51:14.287Z',
}

class UnexpectedAnswerError extends Error {
  constructor() {
    super('Unexpected answer')
    this.name = 'UnexpectedAnswerError'
  }
}

function openTicket(number: number): TrackedTicket {
  return {
    number,
    title: `Ticket ${String(number)}`,
    state: 'open',
    url: `https://example.test/issues/${String(number)}`,
    labels: [],
    assignees: [],
    updatedAt: '2026-11-30T09:00:00.000Z',
  }
}

function createLoader(sources: Partial<TicketsToBuildSources>): TicketsToBuildLoader {
  return new TicketsToBuildLoader({
    listEpicSummaries: async () => [EPIC],
    listDeliverables: async () => [],
    listOpenTickets: async () => [],
    listChangeRequestsForTickets: async () => [],
    ...sources,
  })
}

describe('TicketsToBuildLoader', () => {
  it('loads the plan of an epic with its deliverables', async () => {
    const deliverables = [
      { code: 'D1.1', title: 'Load the workflow', issueNumber: 501, dependsOn: [] },
    ]
    const loader = createLoader({ listDeliverables: async () => deliverables })

    expect(await loader.load()).toStrictEqual({
      deliveryPlans: [
        {
          epicSlug: 'phase-13',
          epicCode: 'EP-13',
          epicTitle: 'Phase 13',
          issueNumbers: [501],
          deliverables,
        },
      ],
      openTickets: [],
      changeRequests: [],
    })
  })

  it('loads the epic with the lowest code first', async () => {
    const loader = createLoader({
      listEpicSummaries: async () => [
        { ...EPIC, slug: 'phase-14', code: 'EP-14' },
        { ...EPIC, slug: 'phase-9', code: 'EP-9' },
      ],
    })

    const { deliveryPlans } = await loader.load()

    expect(deliveryPlans.map((plan) => plan.epicSlug)).toStrictEqual(['phase-9', 'phase-14'])
  })

  it.each<{ readonly situation: string; readonly epic: Partial<EpicSummary> }>([
    { situation: 'shipped', epic: { archiveState: 'shipped' } },
    { situation: 'still being planned', epic: { stage: 'delivery-planning' } },
  ])('leaves out an epic that is $situation', async ({ epic }) => {
    const loader = createLoader({ listEpicSummaries: async () => [{ ...EPIC, ...epic }] })

    expect((await loader.load()).deliveryPlans).toStrictEqual([])
  })

  it('loads only the tickets of the requested epic', async () => {
    const listChangeRequestsForTickets = vi.fn<
      TicketsToBuildSources['listChangeRequestsForTickets']
    >(async () => [])
    const loader = createLoader({
      listEpicSummaries: async () => [
        EPIC,
        { ...EPIC, slug: 'phase-14', githubIssueNumbers: [601] },
      ],
      listDeliverables: async () => [
        { code: 'D1.1', title: 'Load the workflow', issueNumber: 502, dependsOn: [] },
        { code: 'D1.2', title: 'Write the log', dependsOn: [] },
      ],
      listOpenTickets: async () => [501, 502, 601, 700].map((number) => openTicket(number)),
      listChangeRequestsForTickets,
    })

    const { openTickets } = await loader.load('phase-13')

    expect(openTickets.map((ticket) => ticket.number)).toStrictEqual([501, 502])
    expect(listChangeRequestsForTickets).toHaveBeenCalledWith([501, 502])
  })

  it('loads no tickets but the reason when the tracker is unavailable', async () => {
    const loader = createLoader({
      listOpenTickets: vi.fn().mockRejectedValue(new IssueTrackerUnavailableError('no network')),
    })

    expect(await loader.load()).toStrictEqual({
      deliveryPlans: [],
      openTickets: [],
      changeRequests: [],
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    })
  })

  it('fails when the tickets fail for another reason', async () => {
    const loader = createLoader({
      listOpenTickets: vi.fn().mockRejectedValue(new UnexpectedAnswerError()),
    })

    await expect(loader.load()).rejects.toThrow('Unexpected answer')
  })
})
