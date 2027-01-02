import type { CommentThreadSnapshot } from '@software-factory/planning-published-language'

const ANCHOR = {
  quote: 'refractive frosted glass panels',
  prefix: 'paired with ',
  suffix: '.',
  headingPath: 'PRD: Software Factory UX',
} as const

export function threadSnapshot(overrides: Partial<CommentThreadSnapshot>): CommentThreadSnapshot {
  return {
    id: 'T-01',
    epicSlug: 'software-factory-ux',
    docType: 'prd',
    anchor: ANCHOR,
    anchorState: 'attached',
    status: 'open',
    messages: [
      {
        id: 'M-01',
        author: 'human',
        body: 'Say it plainer.',
        createdAt: '2026-11-20T09:00:00.000Z',
      },
      {
        id: 'M-02',
        author: 'agent',
        body: 'Plainer wording below.',
        createdAt: '2026-11-20T09:30:00.000Z',
      },
    ],
    createdAt: '2026-11-20T09:00:00.000Z',
    updatedAt: '2026-11-20T09:30:00.000Z',
    ...overrides,
  }
}
