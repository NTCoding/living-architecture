import { describe, expect, it } from 'vitest'
import { CannotWorkOnPullRequest, PullRequestCheckout } from './pull-request-checkout'

function checkout(overrides: Readonly<Record<string, unknown>> = {}): PullRequestCheckout {
  return PullRequestCheckout.parse({
    pullRequestNumber: 600,
    isOpen: true,
    isFromFork: false,
    branch: 'issue-455-guard',
    checkedOutAt: '/worktree',
    clean: true,
    ahead: 0,
    behind: 0,
    ...overrides,
  })
}

describe('PullRequestCheckout', () => {
  it.each([
    ['a clean checkout that matches GitHub', checkout()],
    ['an old local branch that nobody checked out', checkout({ checkedOutAt: null, behind: 2 })],
  ])('accepts %s', (_label, candidate) => {
    expect(candidate.refusal()).toBeNull()
  })

  it.each([
    ['a closed pull request', { isOpen: false }, "The pull request 600 isn't open."],
    ['a fork', { isFromFork: true }, 'comes from a fork'],
    ['uncommitted changes', { clean: false }, 'uncommitted changes at /worktree'],
    ['commits that were never pushed', { ahead: 1 }, "has commits that aren't on GitHub"],
    ['a checkout that is behind', { behind: 1 }, 'is behind GitHub'],
  ])('refuses %s', (_label, facts, reason) => {
    expect(checkout(facts).refusal()).toContain(reason)
  })

  it('stops work on a pull request that it cannot change', () => {
    expect(() => checkout({ isOpen: false }).requireUsable()).toThrow(CannotWorkOnPullRequest)
  })

  it('lets work start on a usable checkout', () => {
    expect(() => checkout().requireUsable()).not.toThrow()
  })
})
