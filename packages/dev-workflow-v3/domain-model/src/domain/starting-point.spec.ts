import { describe, expect, it } from 'vitest'
import { CannotStartFromHere, StartingPoint } from './starting-point'

const fresh = {
  defaultBranch: 'main',
  checkout: { clean: true, branch: 'main', fromDefault: { ahead: 0, behind: 0 } },
  target: { branch: 'issue-455-guard', fromDefault: null, checkedOutAt: null },
}

function withCheckout(checkout: Readonly<Record<string, unknown>>): StartingPoint {
  return StartingPoint.parse({ ...fresh, checkout: { ...fresh.checkout, ...checkout } })
}

function withTarget(target: Readonly<Record<string, unknown>>): StartingPoint {
  return StartingPoint.parse({ ...fresh, target: { ...fresh.target, ...target } })
}

describe('StartingPoint', () => {
  it.each([
    ['a clean checkout of the default branch', StartingPoint.parse(fresh)],
    ['a checkout that is behind', withCheckout({ fromDefault: { ahead: 0, behind: 3 } })],
    ['an unused branch', withTarget({ fromDefault: { ahead: 0, behind: 0 } })],
  ])('accepts %s', (_label, point) => {
    expect(point.refusal()).toBeNull()
  })

  it.each([
    ['uncommitted changes', withCheckout({ clean: false }), 'uncommitted changes'],
    ['a detached HEAD', withCheckout({ branch: null }), 'detached HEAD'],
    [
      'commits that are not on the default branch',
      withCheckout({ branch: 'spike', fromDefault: { ahead: 1, behind: 0 } }),
      "The branch spike has commits that origin/main doesn't have.",
    ],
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
    [
      'a target with commits',
      withTarget({ fromDefault: { ahead: 1, behind: 0 } }),
      'already exists with commits of its own',
    ],
    [
      'a target that is behind',
      withTarget({ fromDefault: { ahead: 0, behind: 1 } }),
      'it is behind origin/main',
    ],
  ])('refuses %s', (_label, point, reason) => {
    expect(point.refusal()).toContain(reason)
  })

  it('stops a run that cannot start', () => {
    expect(() => withCheckout({ clean: false }).requireFresh()).toThrow(CannotStartFromHere)
  })

  it('lets a run start from a fresh checkout', () => {
    expect(() => StartingPoint.parse(fresh).requireFresh()).not.toThrow()
  })
})
