import { describe, expect, it } from 'vitest'
import {
  CHANGE_REQUEST_STATES,
  IssueTrackerUnavailableError,
  REVIEW_DECISIONS,
  TICKET_STATES,
  parseChangeRequest,
  parseMilestoneTicketGroup,
  parseTrackedTicket,
} from '../index'

describe('issue-tracking published-language', () => {
  it('exposes closed issue-tracking enumerations and errors', () => {
    const error = new IssueTrackerUnavailableError('offline')
    expect(TICKET_STATES).toStrictEqual(['open', 'closed'])
    expect(CHANGE_REQUEST_STATES).toStrictEqual(['open', 'merged', 'closed'])
    expect(REVIEW_DECISIONS).toStrictEqual(['approved', 'changes-requested', 'review-required'])
    expect(error.message).toContain('offline')
  })

  it('parses valid TrackedTicket, ChangeRequest, and MilestoneTicketGroup contracts', () => {
    const ticket = parseTrackedTicket({
      number: 501,
      title: 'Living CAD shell',
      state: 'closed',
      url: 'https://github.com/NTCoding/living-architecture/issues/501',
      milestoneTitle: 'software-factory-ux',
      labels: ['factory'],
      updatedAt: '2026-11-28T10:00:00.000Z',
    })
    const cr = parseChangeRequest({
      number: 601,
      title: 'feat(web): CAD shell',
      state: 'merged',
      isDraft: false,
      url: 'https://github.com/NTCoding/living-architecture/pull/601',
      linkedTicketNumbers: [501],
      reviewDecision: 'approved',
      updatedAt: '2026-11-28T10:05:00.000Z',
    })
    const group = parseMilestoneTicketGroup({
      code: 'M1',
      title: 'Flow-First Shell',
      deliverables: [],
      mergedCount: 0,
      totalCount: 0,
    })

    expect(ticket.success).toBe(true)
    expect(cr.success).toBe(true)
    expect(group.success).toBe(true)
  })

  it('rejects invalid contracts with formatted issues', () => {
    const badTicket = parseTrackedTicket({ number: -1 })
    const badCr = parseChangeRequest({ number: 0 })

    expect(badTicket.success).toBe(false)
    expect(badCr.success).toBe(false)
  })
})
