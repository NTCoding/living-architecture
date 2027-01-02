import { describe, expect, it } from 'vitest'
import { IssueTrackerUnavailableError, TICKET_STATES, parseTrackedTicket } from '../index'

const CLOSED_TICKET = {
  number: 501,
  title: 'Living CAD shell',
  state: 'closed',
  url: 'https://github.com/NTCoding/living-architecture/issues/501',
  milestoneTitle: 'software-factory-ux',
  labels: ['factory'],
  assignees: ['octocat'],
  updatedAt: '2026-11-28T10:00:00.000Z',
}

describe('TICKET_STATES', () => {
  it('lists the states open, closed', () => {
    expect(TICKET_STATES).toStrictEqual(['open', 'closed'])
  })
})

describe('IssueTrackerUnavailableError', () => {
  it('has the reason of the failure in its message', () => {
    const error = new IssueTrackerUnavailableError('offline')

    expect(error.message).toContain('offline')
  })
})

describe('parseTrackedTicket', () => {
  it('accepts a closed ticket', () => {
    const parsed = parseTrackedTicket(CLOSED_TICKET)

    expect(parsed.success).toBe(true)
  })

  it('rejects a ticket with a negative number', () => {
    const parsed = parseTrackedTicket({ ...CLOSED_TICKET, number: -1 })

    expect(parsed.success).toBe(false)
  })
})
