import { describe, expect, it } from 'vitest'
import { CHANGE_REQUEST_STATES, REVIEW_DECISIONS, parseChangeRequest } from '../index'

const MERGED_CHANGE_REQUEST = {
  number: 601,
  title: 'feat(web): CAD shell',
  state: 'merged',
  isDraft: false,
  url: 'https://github.com/NTCoding/living-architecture/pull/601',
  linkedTicketNumbers: [501],
  reviewDecision: 'approved',
  updatedAt: '2026-11-28T10:05:00.000Z',
}

describe('CHANGE_REQUEST_STATES', () => {
  it('lists the 3 states of a change request', () => {
    expect(CHANGE_REQUEST_STATES).toStrictEqual(['open', 'merged', 'closed'])
  })
})

describe('REVIEW_DECISIONS', () => {
  it('lists the 3 decisions of a review', () => {
    expect(REVIEW_DECISIONS).toStrictEqual(['approved', 'changes-requested', 'review-required'])
  })
})

describe('parseChangeRequest', () => {
  it('accepts a merged change request with an approved review', () => {
    const parsed = parseChangeRequest(MERGED_CHANGE_REQUEST)

    expect(parsed.success).toBe(true)
  })

  it('rejects a change request with the number 0', () => {
    const parsed = parseChangeRequest({ ...MERGED_CHANGE_REQUEST, number: 0 })

    expect(parsed.success).toBe(false)
  })
})
