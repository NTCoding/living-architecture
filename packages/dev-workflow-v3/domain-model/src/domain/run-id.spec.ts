import { describe, expect, it } from 'vitest'
import { InvalidRunId, RunId } from './run-id'

describe('RunId', () => {
  it.each(['issue-600', 'issue-600-2', 'pull-request-12'])('reads %s back', (written) => {
    expect(RunId.parse(written).value()).toBe(written)
  })

  it.each(['600', 'issue-', 'issue-0', 'issue-600-0', 'issue-600-review-1'])(
    'rejects %s',
    (written) => {
      expect(() => RunId.parse(written)).toThrow(InvalidRunId)
    },
  )

  it('reads nothing from an id that the factory did not give', () => {
    expect(RunId.parseIfKnown('3f0c')).toBeNull()
  })

  it('leaves the number of a first attempt out', () => {
    expect(RunId.fromAttempt('issue', 600, 1).value()).toBe('issue-600')
  })

  it('counts a run without a suffix as the first attempt', () => {
    expect(RunId.parse('issue-600').attempt()).toBe(1)
  })

  it('reads the attempt from the suffix', () => {
    expect(RunId.parse('issue-600-3').attempt()).toBe(3)
  })

  it('shares its subject with every attempt', () => {
    expect(RunId.parse('issue-600-3').subject()).toBe('issue-600')
  })

  it('knows the number of its issue', () => {
    expect(RunId.parse('issue-600-3').number()).toBe(600)
  })

  it('gives a review cycle an id of its own', () => {
    expect(RunId.parse('issue-600-3').ofReviewCycle(2)).toBe('issue-600-3-review-2')
  })

  it('lists the ids of every review cycle that a run can have', () => {
    expect(RunId.parse('issue-600').reviewCycles()).toStrictEqual([
      'issue-600-review-1',
      'issue-600-review-2',
      'issue-600-review-3',
      'issue-600-review-4',
      'issue-600-review-5',
      'issue-600-review-6',
    ])
  })
})
