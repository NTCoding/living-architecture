import { describe, expect, it } from 'vitest'
import { RequiredReading } from './required-reading'

describe('RequiredReading', () => {
  it.each([
    'docs/conventions/software-design.md',
    'docs/conventions/standard-patterns.md',
    'docs/conventions/anti-patterns.md',
    'docs/conventions/testing.md',
    'docs/architecture/adr/ADR-002-allowed-folder-structures.md',
    '.riviere/role-enforcement.config.ts',
    '.riviere/role-selection-guide.md',
  ])('requires %s before any code', (document) => {
    expect(RequiredReading.singleton().beforeWork()).toContain(`- ${document}`)
  })

  it('requires the review feedback checks before the reviewers see the change', () => {
    expect(RequiredReading.singleton().beforeReview()).toContain(
      'docs/conventions/review-feedback-checks.md',
    )
  })
})
