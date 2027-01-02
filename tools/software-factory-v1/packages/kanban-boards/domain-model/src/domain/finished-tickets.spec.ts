import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import { describe, expect, it } from 'vitest'
import { FinishedTickets } from './finished-tickets'

const TICKET: TrackedTicket = {
  number: 409,
  title: 'Load a named workflow',
  state: 'open',
  url: 'https://example.test/issues/409',
  labels: [],
  assignees: [],
  updatedAt: '2026-11-28T10:00:00.000Z',
}

const CHANGE_REQUEST: ChangeRequest = {
  number: 431,
  title: 'Load a named workflow',
  state: 'open',
  isDraft: false,
  url: 'https://example.test/pull/431',
  linkedTicketNumbers: [409],
  updatedAt: '2026-11-28T10:00:00.000Z',
}

describe('FinishedTickets', () => {
  it('includes a closed ticket', () => {
    const finishedTickets = FinishedTickets.fromTracker([{ ...TICKET, state: 'closed' }], [])

    expect(finishedTickets.includes(409)).toBe(true)
  })

  it('includes an open ticket whose change request is merged', () => {
    const finishedTickets = FinishedTickets.fromTracker(
      [TICKET],
      [{ ...CHANGE_REQUEST, state: 'merged' }],
    )

    expect(finishedTickets.includes(409)).toBe(true)
  })

  it.each(['open', 'closed'] as const)(
    'leaves out an open ticket whose change request is %s',
    (state) => {
      const finishedTickets = FinishedTickets.fromTracker([TICKET], [{ ...CHANGE_REQUEST, state }])

      expect(finishedTickets.includes(409)).toBe(false)
    },
  )

  it('counts a closed ticket with a merged change request once', () => {
    const finishedTickets = FinishedTickets.fromTracker(
      [{ ...TICKET, state: 'closed' }],
      [{ ...CHANGE_REQUEST, state: 'merged' }],
    )

    expect(finishedTickets.countAmong([409, 410])).toBe(1)
  })
})
