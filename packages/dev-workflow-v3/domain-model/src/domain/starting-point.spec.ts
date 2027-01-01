import { describe, expect, it } from 'vitest'
import { CannotStartFromHere, StartingPoint } from './starting-point'

const fresh = {
  defaultBranch: 'main',
  checkout: { clean: true, fromDefault: { ahead: 0, behind: 0 } },
  target: { branch: 'issue-455-guard', fromDefault: null, checkedOutAt: null, isUnused: false },
}

function withCheckout(checkout: Readonly<Record<string, unknown>>): StartingPoint {
  return StartingPoint.parse({ ...fresh, checkout: { ...fresh.checkout, ...checkout } })
}

function withTarget(target: Readonly<Record<string, unknown>>): StartingPoint {
  return StartingPoint.parse({ ...fresh, target: { ...fresh.target, ...target } })
}

const ownCommits = { fromDefault: { ahead: 1, behind: 0 } }

describe('StartingPoint', () => {
  it.each([
    ['a branch that does not exist', StartingPoint.parse(fresh)],
    ['an unused branch', withTarget({ fromDefault: { ahead: 0, behind: 0 } })],
    [
      'the unused branch of a try that stopped early',
      withTarget({
        fromDefault: { ahead: 0, behind: 1 },
        checkedOutAt: '/worktrees/issue-455-guard',
        isUnused: true,
      }),
    ],
    ['a checkout with uncommitted changes', withCheckout({ clean: false })],
    ['a checkout with commits of its own', withCheckout(ownCommits)],
  ])('accepts %s', (_label, point) => {
    expect(point.refusal()).toBeNull()
  })

  it.each([
    ['the default branch as its target', withTarget({ branch: 'main' }), 'default branch main'],
    [
      'a target that is checked out elsewhere',
      withTarget({ checkedOutAt: '/other/worktree' }),
      'already checked out at /other/worktree',
    ],
    [
      'a target that has diverged',
      withTarget({ fromDefault: { ahead: 1, behind: 1 } }),
      'it has diverged from origin/main',
    ],
    ['a target with commits', withTarget(ownCommits), 'already exists with commits of its own'],
    [
      'a target that is behind',
      withTarget({ fromDefault: { ahead: 0, behind: 1 } }),
      'it is behind origin/main',
    ],
  ])('refuses %s', (_label, point, reason) => {
    expect(point.refusal()).toContain(reason)
  })

  it('stops a run that cannot start', () => {
    expect(() => withTarget({ branch: 'main' }).requireFreeBranch()).toThrow(CannotStartFromHere)
  })

  it('lets a run start on a free branch', () => {
    expect(() => StartingPoint.parse(fresh).requireFreeBranch()).not.toThrow()
  })

  it.each([
    [
      'uncommitted changes',
      withCheckout({ clean: false }),
      "The run starts from origin/main. It doesn't contain the uncommitted changes in this checkout.",
    ],
    [
      'commits of its own',
      withCheckout(ownCommits),
      "The run starts from origin/main. It doesn't contain the commits that only this checkout has.",
    ],
    [
      'uncommitted changes and commits of its own',
      withCheckout({ clean: false, ...ownCommits }),
      "The run starts from origin/main. It doesn't contain the uncommitted changes in this checkout or the commits that only this checkout has.",
    ],
  ])('notices a checkout with %s', (_label, point, notice) => {
    expect(point.notice()).toBe(notice)
  })

  it.each([
    ['is up to date', StartingPoint.parse(fresh)],
    ['is behind', withCheckout({ fromDefault: { ahead: 0, behind: 3 } })],
  ])('has no notice for a clean checkout that %s', (_label, point) => {
    expect(point.notice()).toBeNull()
  })
})
