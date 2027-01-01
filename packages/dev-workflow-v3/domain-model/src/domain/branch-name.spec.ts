import { describe, expect, it } from 'vitest'
import { BranchName } from './branch-name'

describe('BranchName', () => {
  it('builds a branch from the issue number and title', () => {
    expect(BranchName.fromIssueNumberAndTitle(455, 'Add a review cycle').value()).toBe(
      'issue-455-add-a-review-cycle',
    )
  })

  it('puts the attempt in the name so a new start gets its own branch', () => {
    const branch = BranchName.fromIssueNumberAndTitle(500, 'Add a shared AI CLI boundary', 2)

    expect(branch.value()).toBe('issue-500-2-add-a-shared-ai-cli-boundary')
  })

  it('replaces the punctuation of the title with dashes', () => {
    const branch = BranchName.fromIssueNumberAndTitle(455, "Review: it's done!")

    expect(branch.value()).toBe('issue-455-review-it-s-done')
  })

  it('cuts the title at sixty characters', () => {
    const branch = BranchName.fromIssueNumberAndTitle(455, 'a'.repeat(61))

    expect(branch.value()).toBe(`issue-455-${'a'.repeat(60)}`)
  })

  it('drops a trailing dash when the title is cut at sixty characters', () => {
    const branch = BranchName.fromIssueNumberAndTitle(7, `${'a'.repeat(59)} b c`)

    expect(branch.value()).toBe(`issue-7-${'a'.repeat(59)}`)
  })

  it('parses an existing branch name', () => {
    expect(BranchName.parse('issue-455-add-a-review-cycle').value()).toBe(
      'issue-455-add-a-review-cycle',
    )
  })

  it.each([
    ['issue-455-add-a-review-cycle', 'issue-455'],
    ['issue-455-2-add-a-review-cycle', 'issue-455'],
    ['feature/issue-455-review', 'feature/issue-455-review'],
  ])('knows that %s is for %s', (branch, subject) => {
    expect(BranchName.parse(branch).subject()).toBe(subject)
  })

  it('rejects a blank branch name', () => {
    expect(() => BranchName.parse(' ')).toThrow('String must contain at least 1 character(s)')
  })
})
