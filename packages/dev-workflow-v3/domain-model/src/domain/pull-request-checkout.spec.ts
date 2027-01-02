import { describe, expect, it } from 'vitest'
import { PullRequestCheckout } from './pull-request-checkout'

function checkout(overrides: Readonly<Record<string, unknown>> = {}): PullRequestCheckout {
  return PullRequestCheckout.parse({
    branch: 'issue-455-guard',
    checkedOutAt: '/checkout',
    clean: true,
    ahead: 0,
    ...overrides,
  })
}

describe('PullRequestCheckout', () => {
  it('has no notice when the local copy adds nothing to the branch on GitHub', () => {
    expect(checkout().notice()).toBeNull()
  })

  it.each([
    ['uncommitted changes', { clean: false }, 'the uncommitted changes at /checkout'],
    ['commits that were never pushed', { ahead: 1 }, "the local commits that aren't on GitHub"],
    [
      'both',
      { clean: false, ahead: 1 },
      "the uncommitted changes at /checkout or the local commits that aren't on GitHub",
    ],
  ])('has a notice about %s', (_what, facts, missing) => {
    expect(checkout(facts).notice()).toBe(
      `The run works on the branch issue-455-guard as it is on GitHub. It doesn't contain ${missing}.`,
    )
  })
})
