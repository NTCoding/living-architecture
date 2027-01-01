import { describe, expect, it } from 'vitest'
import { CannotWorkOnPullRequest, PullRequestToChange } from './pull-request-to-change'

function pullRequest(overrides: Readonly<Record<string, unknown>> = {}): PullRequestToChange {
  return PullRequestToChange.parse({ number: 600, isOpen: true, isFromFork: false, ...overrides })
}

describe('PullRequestToChange', () => {
  it('accepts an open pull request of this repository', () => {
    expect(pullRequest().refusal()).toBeNull()
  })

  it.each([
    ['a closed pull request', { isOpen: false }, "The pull request 600 isn't open."],
    [
      'a pull request from a fork',
      { isFromFork: true },
      'The pull request 600 comes from a fork. The factory can only push to the branches of this repository.',
    ],
  ])('refuses %s', (_what, facts, reason) => {
    expect(pullRequest(facts).refusal()).toBe(reason)
  })

  it('throws the refusal when the pull request has to be changeable', () => {
    expect(() => pullRequest({ isOpen: false }).requireChangeable()).toThrow(
      CannotWorkOnPullRequest,
    )
  })

  it('lets work start on a pull request that can change', () => {
    expect(() => pullRequest().requireChangeable()).not.toThrow()
  })
})
