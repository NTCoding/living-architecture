import { describe, expect, it } from 'vitest'
import { InvalidReviewerStatus, ReviewerStatus } from './reviewer-status'

describe('ReviewerStatus', () => {
  it.each(['PENDING', 'RATE_LIMITED', 'OPEN_FEEDBACK', 'APPROVED', 'UNFINISHED'])(
    'parses the status name %s',
    (name) => {
      expect(ReviewerStatus.parse(name).name()).toBe(name)
    },
  )

  it('rejects an unknown status name', () => {
    expect(() => ReviewerStatus.parse('REQUESTED_CHANGES')).toThrow(InvalidReviewerStatus)
  })

  it('reports pending only for a pending status', () => {
    expect(ReviewerStatus.parse('PENDING').isPending()).toBe(true)
    expect(ReviewerStatus.parse('APPROVED').isPending()).toBe(false)
  })

  it.each([
    ['UNFINISHED', true],
    ['APPROVED', false],
  ])('knows whether a reviewer with the status %s stopped early', (name, unfinished) => {
    expect(ReviewerStatus.parse(name).isUnfinished()).toBe(unfinished)
  })

  it('reports open feedback only for an open feedback status', () => {
    expect(ReviewerStatus.parse('OPEN_FEEDBACK').isOpenFeedback()).toBe(true)
    expect(ReviewerStatus.parse('APPROVED').isOpenFeedback()).toBe(false)
  })

  it('treats a rate limited reviewer as approved, so the cycle can close', () => {
    expect(ReviewerStatus.parse('RATE_LIMITED').isApproved()).toBe(true)
    expect(ReviewerStatus.parse('APPROVED').isApproved()).toBe(true)
    expect(ReviewerStatus.parse('OPEN_FEEDBACK').isApproved()).toBe(false)
  })
})
