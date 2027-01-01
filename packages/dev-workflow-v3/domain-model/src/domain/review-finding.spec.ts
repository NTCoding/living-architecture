import { describe, expect, it } from 'vitest'
import { ReviewFinding } from './review-finding'
import { codeReviewer, reviewFinding } from './__fixtures__/review-test-fixtures'

describe('ReviewFinding', () => {
  it('keeps the file, the line, the rule and the summary', () => {
    const finding = reviewFinding()

    expect(finding.reviewer().name()).toBe('code-review')
    expect(finding.file()).toBe('src/order.ts')
    expect(finding.line()).toBe(12)
    expect([finding.rule(), finding.summary()]).toStrictEqual([
      'SD-005',
      'A domain decision sits in the adapter.',
    ])
  })

  it('names the rule at the start of the comment body when there is one', () => {
    expect(reviewFinding().body()).toBe('**SD-005** A domain decision sits in the adapter.')
  })

  it('uses the plain summary when no rule applies', () => {
    expect(reviewFinding({ rule: null }).body()).toBe('A domain decision sits in the adapter.')
  })

  it.each([
    ['a blank file', { file: '  ' }, 'String must contain at least 1 character(s)'],
    ['a line before the first one', { line: 0 }, 'Number must be greater than 0'],
    ['a blank summary', { summary: ' ' }, 'String must contain at least 1 character(s)'],
  ])('rejects a finding with %s', (_what, overrides, problem) => {
    expect(() => reviewFinding(overrides)).toThrow(problem)
  })

  it('rejects an empty rule name when a rule is given', () => {
    expect(() => reviewFinding({ rule: ' ' })).toThrow(
      'String must contain at least 1 character(s)',
    )
  })

  it('comments on the line that it is about', () => {
    expect(reviewFinding().commentLine()).toStrictEqual({ path: 'src/order.ts', line: 12 })
  })

  it.each([
    ['the pull request', { file: null, line: null }],
    ['src/order.ts', { file: 'src/order.ts', line: null }],
  ])('has no line to comment on when it is about %s', (place, location) => {
    const finding = ReviewFinding.parse({
      reviewer: codeReviewer,
      rule: null,
      summary: 'The issue asks for a list command.',
      ...location,
    })

    expect([finding.commentLine(), finding.place()]).toStrictEqual([null, place])
  })

  it('is placed at its file and line', () => {
    expect(reviewFinding().place()).toBe('src/order.ts:12')
  })
})
