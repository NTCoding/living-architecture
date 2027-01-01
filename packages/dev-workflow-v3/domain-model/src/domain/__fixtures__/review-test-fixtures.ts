import { ReviewFinding } from '../review-finding'
import { Reviewer } from '../agents/reviewer'

export const architectureReviewer = Reviewer.fromName('architecture-review')

export const codeReviewer = Reviewer.fromName('code-review')

export const bugScanner = Reviewer.fromName('bug-scanner')

type FindingInput = Parameters<typeof ReviewFinding.parse>[0]

export function reviewFinding(overrides: Partial<FindingInput> = {}): ReviewFinding {
  return ReviewFinding.parse({
    reviewer: codeReviewer,
    file: 'src/order.ts',
    line: 12,
    rule: 'SD-005',
    summary: 'A domain decision sits in the adapter.',
    ...overrides,
  })
}
