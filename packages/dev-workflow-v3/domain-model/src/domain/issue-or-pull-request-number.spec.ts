import { describe, expect, it } from 'vitest'
import {
  InvalidIssueOrPullRequestNumber,
  IssueOrPullRequestNumber,
} from './issue-or-pull-request-number'

describe('IssueOrPullRequestNumber', () => {
  it('reads a number that somebody typed', () => {
    expect(IssueOrPullRequestNumber.parse(' 600 ').value()).toBe(600)
  })

  it.each(['0', '-1', '1.5', '#600', 'six hundred', ''])('rejects "%s"', (typed) => {
    expect(() => IssueOrPullRequestNumber.parse(typed)).toThrow(InvalidIssueOrPullRequestNumber)
  })
})
