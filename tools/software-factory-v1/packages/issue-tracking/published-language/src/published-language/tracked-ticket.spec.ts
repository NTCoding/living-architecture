import { describe, expect, it } from 'vitest'
import { IssueTrackerUnavailableError, TICKET_STATES, parseTrackedTicket } from '../index'

describe('TrackedTicket', () => {
  it('enumerates open alongside closed ticket states', () => {
    expect(TICKET_STATES).toStrictEqual(['open', 'closed'])
  })

  it('formats IssueTrackerUnavailableError with the failure reason', () => {
    const error = new IssueTrackerUnavailableError('offline')

    expect(error.message).toContain('offline')
  })

  it('parses a valid TrackedTicket payload', () => {
    const parsed = parseTrackedTicket({
      number: 501,
      title: 'Living CAD shell',
      state: 'closed',
      url: 'https://github.com/NTCoding/living-architecture/issues/501',
      milestoneTitle: 'software-factory-ux',
      labels: ['factory'],
      assignees: ['octocat'],
      updatedAt: '2026-11-28T10:00:00.000Z',
    })

    expect(parsed.success).toBe(true)
  })

  it('rejects an invalid TrackedTicket payload with formatted issues', () => {
    const parsed = parseTrackedTicket({ number: -1 })

    expect(parsed.success).toBe(false)
  })
})
