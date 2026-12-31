import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type { PlannedMilestone } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { MilestoneTickets } from '../index'

const MILESTONE: PlannedMilestone = {
  code: 'M1',
  title: 'Foundation',
  deliverables: [
    {
      milestoneCode: 'M1',
      code: 'D1.1',
      title: 'Build the store',
      markdown: '#### D1.1: Build the store (#501)',
      acceptanceCriteria: [],
      dependsOn: [],
      issueNumber: 501,
    },
    {
      milestoneCode: 'M1',
      code: 'D1.2',
      title: 'Wire the adapter',
      markdown: '#### D1.2: Wire the adapter',
      acceptanceCriteria: [],
      dependsOn: [],
    },
  ],
}

function ticket(state: TrackedTicket['state']): TrackedTicket {
  return {
    number: 501,
    title: 'Store role facts',
    state,
    url: 'https://github.com/NTCoding/living-architecture/issues/501',
    labels: [],
    assignees: [],
    updatedAt: '2026-12-31T10:00:00.000Z',
  }
}

function changeRequest(state: ChangeRequest['state'], ticketNumber: number): ChangeRequest {
  return {
    number: 551,
    title: 'feat: store role facts',
    state,
    isDraft: false,
    url: 'https://github.com/NTCoding/living-architecture/pull/551',
    linkedTicketNumbers: [ticketNumber],
    updatedAt: '2026-12-31T10:00:00.000Z',
  }
}

describe('MilestoneTickets', () => {
  it('puts the ticket and the change requests beside their deliverable', () => {
    const [deliverable] = MilestoneTickets.fromPlannedMilestone({
      milestone: MILESTONE,
      tickets: [ticket('open')],
      changeRequests: [changeRequest('open', 501), changeRequest('open', 900)],
    }).toSnapshot().deliverables

    expect(deliverable).toStrictEqual({
      code: 'D1.1',
      title: 'Build the store',
      ticketNumber: 501,
      ticket: ticket('open'),
      changeRequests: [changeRequest('open', 501)],
    })
  })

  it('leaves the ticket out when the tracker does not have it', () => {
    const [deliverable] = MilestoneTickets.fromPlannedMilestone({
      milestone: MILESTONE,
      tickets: [],
      changeRequests: [],
    }).toSnapshot().deliverables

    expect(deliverable).toStrictEqual({
      code: 'D1.1',
      title: 'Build the store',
      ticketNumber: 501,
      changeRequests: [],
    })
  })

  it('shows a deliverable without an issue with no ticket number', () => {
    const [, deliverable] = MilestoneTickets.fromPlannedMilestone({
      milestone: MILESTONE,
      tickets: [ticket('open')],
      changeRequests: [],
    }).toSnapshot().deliverables

    expect(deliverable).toStrictEqual({
      code: 'D1.2',
      title: 'Wire the adapter',
      changeRequests: [],
    })
  })

  it.each([
    { what: 'an open ticket', tickets: [ticket('open')], changeRequests: [], delivered: 0 },
    { what: 'a closed ticket', tickets: [ticket('closed')], changeRequests: [], delivered: 1 },
    {
      what: 'a merged change request',
      tickets: [ticket('open')],
      changeRequests: [changeRequest('merged', 501)],
      delivered: 1,
    },
  ])('counts $delivered delivered of 2 with $what', ({ tickets, changeRequests, delivered }) => {
    const group = MilestoneTickets.fromPlannedMilestone({
      milestone: MILESTONE,
      tickets,
      changeRequests,
    }).toSnapshot()

    expect(group.mergedCount).toBe(delivered)
    expect(group.totalCount).toBe(2)
  })
})
