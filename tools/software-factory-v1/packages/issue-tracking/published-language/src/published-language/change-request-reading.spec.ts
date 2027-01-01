import { describe, expect, it } from 'vitest'
import type { ChangeRequest } from './change-request'
import { ChangeRequestReading } from './change-request-reading'

const APPROVED: ChangeRequest = {
  number: 599,
  title: 'Add extractor pipeline',
  state: 'open',
  isDraft: false,
  url: 'https://github.com/NTCoding/living-architecture/pull/599',
  linkedTicketNumbers: [401],
  reviewDecision: 'approved',
  updatedAt: '2026-11-29T09:30:00.000Z',
}

describe('ChangeRequestReading', () => {
  it('is ready for the review of the person when the reviewers approved it', () => {
    expect(ChangeRequestReading.fromChangeRequest(APPROVED).isReadyForReview()).toBe(true)
  })

  it.each([
    { situation: 'merged', changeRequest: { ...APPROVED, state: 'merged' as const } },
    { situation: 'a draft', changeRequest: { ...APPROVED, isDraft: true } },
    { situation: 'not reviewed', changeRequest: { ...APPROVED, reviewDecision: undefined } },
  ])('is not ready for the review of the person when it is $situation', ({ changeRequest }) => {
    expect(ChangeRequestReading.fromChangeRequest(changeRequest).isReadyForReview()).toBe(false)
  })
})
