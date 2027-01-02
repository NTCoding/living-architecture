import { describe, expect, it } from 'vitest'
import { InvalidReviewerName, Reviewer, Reviewers } from './reviewer'

describe('Reviewer', () => {
  it.each([
    ['architecture-review', 'architecture gatekeeper'],
    ['code-review', 'coding standards enforcer'],
    ['bug-scanner', 'bug hunter'],
    ['task-check', 'completion gatekeeper'],
  ])('briefs the %s reviewer as the %s', (name, persona) => {
    expect(Reviewer.fromName(name).brief()).toContain(persona)
  })

  it('tells the task check to match every listed edge case with a test', () => {
    expect(Reviewer.fromName('task-check').brief()).toContain('perform **literal 1:1 matching**')
  })

  it('tells the task check to accept an approved scope amendment', () => {
    expect(Reviewer.fromName('task-check').brief()).toContain(
      'Treat an explicit scope amendment recorded in that body as authoritative',
    )
  })

  it('accepts a known reviewer name', () => {
    expect(Reviewer.fromName('code-review').name()).toBe('code-review')
  })

  it('rejects an unknown reviewer name', () => {
    expect(() => Reviewer.fromName('design-review')).toThrow(InvalidReviewerName)
  })

  it('compares two reviewers by name', () => {
    expect(Reviewer.fromName('code-review').equals(Reviewer.fromName('code-review'))).toBe(true)
    expect(Reviewer.fromName('code-review').equals(Reviewer.fromName('bug-scanner'))).toBe(false)
  })
})

describe('Reviewers', () => {
  it('lists every reviewer the workflow runs', () => {
    expect(
      Reviewers.singleton()
        .all()
        .map((reviewer) => reviewer.name()),
    ).toStrictEqual(['architecture-review', 'code-review', 'bug-scanner', 'task-check'])
  })

  it('leaves the task check out when no issue is linked', () => {
    expect(Reviewers.singleton().ableToReview(0).includes(Reviewer.fromName('task-check'))).toBe(
      false,
    )
  })

  it('runs the task check when an issue is linked', () => {
    expect(Reviewers.singleton().ableToReview(1).includes(Reviewer.fromName('task-check'))).toBe(
      true,
    )
  })

  it('parses a list of reviewer names', () => {
    expect(
      Reviewers.parse(['code-review'])
        .all()
        .map((reviewer) => reviewer.name()),
    ).toStrictEqual(['code-review'])
  })

  it('rejects a list that holds an unknown reviewer', () => {
    expect(() => Reviewers.parse(['design-review'])).toThrow(InvalidReviewerName)
  })

  it('says whether it includes a reviewer', () => {
    expect(Reviewers.singleton().includes(Reviewer.fromName('bug-scanner'))).toBe(true)
    expect(Reviewers.parse(['code-review']).includes(Reviewer.fromName('bug-scanner'))).toBe(false)
  })
})
