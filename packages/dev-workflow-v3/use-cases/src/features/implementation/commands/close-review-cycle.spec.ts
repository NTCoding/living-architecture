import { describe, expect, it } from 'vitest'
import { CloseReviewCycle } from './close-review-cycle'
import type { CloseReviewCycleInput } from './close-review-cycle'
import { approvedVerdict, statuses } from './__fixtures__/command-test-fixtures'

const cycle = { cycleNumber: 2, statuses, verdicts: [approvedVerdict], unfinished: [] }

function closed(overrides: Partial<CloseReviewCycleInput> = {}) {
  return new CloseReviewCycle().execute({ ...cycle, ...overrides })
}

describe('CloseReviewCycle', () => {
  it('leaves out the reviewer that approved', () => {
    expect(closed().reviewersLeftOut).toStrictEqual(['architecture-review'])
  })

  it('runs the other reviewers again', () => {
    expect(closed().reviewersToRun).toStrictEqual(['code-review', 'bug-scanner', 'task-check'])
  })

  it('runs a reviewer again that did not finish', () => {
    expect(closed({ unfinished: ['bug-scanner'] }).reviewersToRun).toContain('bug-scanner')
  })

  it('shows which reviewer did not finish', () => {
    expect(closed({ unfinished: ['bug-scanner'] }).statuses['bug-scanner']).toBe('UNFINISHED')
  })

  it.each([
    [2, false],
    [3, true],
  ])('reports whether cycle %i is the last one', (cycleNumber, expected) => {
    expect(closed({ cycleNumber }).limitReached).toBe(expected)
  })

  it('accepts a finding without a line', () => {
    const verdict = {
      reviewer: 'task-check',
      status: 'OPEN_FEEDBACK',
      findings: [{ file: null, line: null, rule: null, summary: 'A criterion is not met.' }],
    }

    expect(closed({ verdicts: [verdict] }).statuses['task-check']).toBe('OPEN_FEEDBACK')
  })

  it('rejects a verdict from a reviewer that already approved', () => {
    expect(() => closed({ statuses: { ...statuses, 'architecture-review': 'APPROVED' } })).toThrow(
      'already approved and is left out of later cycles',
    )
  })

  it('rejects an approval that carries findings', () => {
    const verdict = {
      ...approvedVerdict,
      findings: [{ file: 'a.ts', line: 1, rule: null, summary: 'A problem.' }],
    }

    expect(() => closed({ verdicts: [verdict] })).toThrow(
      'An approving verdict cannot carry findings.',
    )
  })
})
