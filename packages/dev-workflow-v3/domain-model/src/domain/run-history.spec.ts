import { describe, expect, it } from 'vitest'
import { RunHistory } from './run-history'

describe('RunHistory', () => {
  describe('nextAttempt', () => {
    it('is the first attempt when the issue never had a run', () => {
      expect(RunHistory.fromIds([]).nextAttempt('issue', 600).value()).toBe('issue-600')
    })

    it('counts on from the newest attempt', () => {
      const history = RunHistory.fromIds(['issue-600', 'issue-600-3'])

      expect(history.nextAttempt('issue', 600).value()).toBe('issue-600-4')
    })

    it.each(['issue-60', 'issue-6001', 'pull-request-600', 'issue-600-review-1', '3f0c'])(
      'leaves %s out of the count',
      (other) => {
        const history = RunHistory.fromIds([other])

        expect(history.nextAttempt('issue', 600).value()).toBe('issue-600')
      },
    )
  })

  describe('newest', () => {
    it('returns the highest attempt', () => {
      const history = RunHistory.fromIds(['issue-600-2', 'issue-600-10', 'issue-600'])

      expect(history.newest(600)?.value()).toBe('issue-600-10')
    })

    it('finds the run of a pull request by its number', () => {
      const history = RunHistory.fromIds(['issue-600', 'pull-request-12'])

      expect(history.newest(12)?.value()).toBe('pull-request-12')
    })

    it('returns nothing when no run has the number', () => {
      expect(RunHistory.fromIds(['issue-60']).newest(600)).toBeNull()
    })
  })
})
