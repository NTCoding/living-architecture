import { describe, expect, it } from 'vitest'
import { PullRequestChecks } from './pull-request-checks'

function checksWith(...checks: readonly unknown[]): PullRequestChecks {
  return PullRequestChecks.parse({ hasConflicts: false, checks })
}

function check(name: string, state: string) {
  return { name, state, url: `https://github.test/checks/${name}` }
}

describe('PullRequestChecks', () => {
  describe('parse', () => {
    it('leaves out the check of CodeRabbit', () => {
      expect(checksWith(check('CodeRabbit', 'failed')).isEmpty()).toBe(true)
    })

    it('rejects a state that the factory does not know', () => {
      expect(() => checksWith(check('main', 'maybe'))).toThrow('Invalid enum value')
    })
  })

  describe('haveConflicts', () => {
    it.each([true, false])('returns %s when GitHub says so', (hasConflicts) => {
      expect(PullRequestChecks.parse({ hasConflicts, checks: [] }).haveConflicts()).toBe(
        hasConflicts,
      )
    })
  })

  describe('haveFinished', () => {
    it('returns true when no check runs', () => {
      const checks = checksWith(check('main', 'passed'), check('knip', 'failed'))

      expect(checks.haveFinished()).toBe(true)
    })

    it('returns false while a check runs', () => {
      const checks = checksWith(check('main', 'running'), check('knip', 'failed'))

      expect(checks.haveFinished()).toBe(false)
    })

    it('returns false when GitHub started no check', () => {
      expect(checksWith().haveFinished()).toBe(false)
    })
  })

  describe('areTheSameAs', () => {
    const checks = checksWith(check('main', 'passed'), check('knip', 'passed'))

    it('returns true for the same checks in another order', () => {
      const other = checksWith(check('knip', 'passed'), check('main', 'passed'))

      expect(checks.areTheSameAs(other)).toBe(true)
    })

    it('returns false when there is a new check', () => {
      const other = checksWith(
        check('main', 'passed'),
        check('knip', 'passed'),
        check('SonarCloud', 'passed'),
      )

      expect(checks.areTheSameAs(other)).toBe(false)
    })
  })

  describe('running', () => {
    it('returns the names of the checks that run', () => {
      const checks = checksWith(check('main', 'running'), check('knip', 'passed'))

      expect(checks.running()).toStrictEqual(['main'])
    })
  })

  describe('failed', () => {
    it('returns the checks that failed with their pages', () => {
      const checks = checksWith(check('main', 'failed'), check('knip', 'passed'))

      expect(checks.failed()).toStrictEqual([
        { name: 'main', url: 'https://github.test/checks/main' },
      ])
    })
  })
})
