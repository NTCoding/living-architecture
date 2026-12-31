import { describe, expect, it } from 'vitest'
import { PullRequestTitle } from './pull-request-title'

type Written = Parameters<typeof PullRequestTitle.from>[0]

function titleOf(overrides: Partial<Written>): string {
  return PullRequestTitle.from({
    commitType: 'feat',
    commitScope: 'factory',
    subject: 'add a review cycle',
    issueNumber: 455,
    issueTitle: 'Review every change',
    ...overrides,
  }).value()
}

describe('PullRequestTitle', () => {
  it('is a conventional commit', () => {
    expect(titleOf({})).toBe('feat(factory): add a review cycle')
  })

  it.each([
    ['a capital at the start', 'Add a review cycle', 'add a review cycle'],
    ['an acronym at the start', 'API without a client', 'api without a client'],
    ['a full stop', 'add a review cycle.', 'add a review cycle'],
    ['line breaks', 'add a\n  review cycle\n', 'add a review cycle'],
    ['the commit type', 'feat(factory): add a review cycle', 'add a review cycle'],
  ])('repairs a subject with %s', (_what, subject, repaired) => {
    expect(titleOf({ subject })).toBe(`feat(factory): ${repaired}`)
  })

  it('keeps an acronym later in the subject', () => {
    expect(titleOf({ subject: 'add an API' })).toBe('feat(factory): add an API')
  })

  it('has a hundred characters at most', () => {
    const subject = `add ${'nine more '.repeat(20)}`

    expect(titleOf({ subject })).toBe(`feat(factory): add ${'nine more '.repeat(8)}`.trimEnd())
  })

  it('cuts a single long word at the limit', () => {
    expect(titleOf({ subject: 'a'.repeat(200) })).toBe(`feat(factory): ${'a'.repeat(85)}`)
  })

  it.each([
    ['a capital', 'Fix', 'fix'],
    ['an unknown word', 'feature', 'chore'],
  ])('repairs a commit type with %s', (_what, commitType, repaired) => {
    expect(titleOf({ commitType })).toBe(`${repaired}(factory): add a review cycle`)
  })

  it.each([
    ['capitals and spaces', 'Review Cycle', 'feat(review-cycle): add a review cycle'],
    ['too many words', 'riviere-extract-config', 'feat(riviere-extract): add a review cycle'],
    ['nothing usable', '---', 'feat: add a review cycle'],
  ])('repairs a scope with %s', (_what, commitScope, repaired) => {
    expect(titleOf({ commitScope })).toBe(repaired)
  })

  it('uses the title of the issue when the subject has no words', () => {
    expect(titleOf({ subject: ' . ' })).toBe('feat(factory): review every change')
  })

  it('uses the number of the issue when nothing else has words', () => {
    expect(titleOf({ subject: '', issueTitle: '...' })).toBe('feat(factory): work on issue 455')
  })
})
