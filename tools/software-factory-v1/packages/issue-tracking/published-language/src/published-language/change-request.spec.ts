import { describe, expect, it } from 'vitest'
import { CHANGE_REQUEST_STATES, REVIEW_DECISIONS, parseChangeRequest } from '../index'

describe('ChangeRequest', () => {
  it('exposes the three change request lifecycle states', () => {
    expect(CHANGE_REQUEST_STATES).toStrictEqual(['open', 'merged', 'closed'])
  })

  it('exposes the three review decision enumerations', () => {
    expect(REVIEW_DECISIONS).toStrictEqual(['approved', 'changes-requested', 'review-required'])
  })

  it('parses a valid ChangeRequest payload', () => {
    const parsed = parseChangeRequest({
      number: 601,
      title: 'feat(web): CAD shell',
      state: 'merged',
      isDraft: false,
      url: 'https://github.com/NTCoding/living-architecture/pull/601',
      linkedTicketNumbers: [501],
      reviewDecision: 'approved',
      updatedAt: '2026-11-28T10:05:00.000Z',
    })

    expect(parsed.success).toBe(true)
  })

  it('rejects a ChangeRequest payload with non-positive number', () => {
    const parsed = parseChangeRequest({ number: 0 })

    expect(parsed.success).toBe(false)
  })
})
