const CONVENTIONS = [
  'docs/conventions/software-design.md',
  'docs/conventions/standard-patterns.md',
  'docs/conventions/anti-patterns.md',
  'docs/conventions/testing.md',
]

const STRUCTURE = [
  'docs/architecture/adr/ADR-002-allowed-folder-structures.md',
  '.riviere/role-enforcement.config.ts',
  '.riviere/role-selection-guide.md',
]

const REVIEW_CHECKS = 'docs/conventions/review-feedback-checks.md'

/**
 * The documents an agent reads before it plans or writes code.
 *
 * @riviere-role value-object
 */
export class RequiredReading {
  declare private readonly brand: 'RequiredReading'

  private constructor(private readonly documents: readonly string[]) {}

  static singleton(): RequiredReading {
    return new RequiredReading([...CONVENTIONS, ...STRUCTURE])
  }

  beforeWork(): string {
    return [
      'Read these documents in full before you plan or write any code:',
      ...this.documents.map((document) => `- ${document}`),
      'Read the definition of every role in `.riviere/role-definitions` that the work touches.',
      'Read the PRD sections and the architecture documents that the issue references.',
    ].join('\n')
  }

  beforeReview(): string {
    return [
      'Review your own change before you return. The reviewers apply the same documents.',
      `Read ${[...CONVENTIONS, REVIEW_CHECKS].join(', ')} again.`,
      'Go through every changed file and compare it with each SD, AP, TS and RFC rule:',
      '- no class, file or variable has a generic name like data, utils, helpers, common, shared, manager, handler or processor (SD-005)',
      '- no logic is written twice (SD-023)',
      '- illegal states cannot be represented (SD-003)',
      '- no fallback hides a missing value (SD-001)',
      '- every changed line has a test, and the coverage stays at 100 per cent without a coverage workaround',
      'Run `pnpm nx run-many -t lint typecheck test -p <the projects you changed>` and',
      '`pnpm nx run @living-architecture/source:role-check`. Fix everything they report.',
      'When a rule cannot be satisfied, return "blocked" and explain which rule and why.',
    ].join('\n')
  }
}
