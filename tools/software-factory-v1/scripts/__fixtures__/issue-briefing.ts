import type { CommentThreadSnapshot } from '@software-factory/planning-published-language'
import type { IssueBriefing } from '../stage-writing'

export function commentOnDeliverable(body: string): CommentThreadSnapshot {
  return {
    id: 'T-01',
    epicSlug: 'role-cache',
    docType: 'delivery',
    anchor: {
      quote: 'D1.1: Build the store',
      prefix: '',
      suffix: '',
      headingPath: 'D1.1: Build the store',
    },
    anchorState: 'attached',
    status: 'resolved',
    messages: [{ id: 'm-1', author: 'human', body, createdAt: '2026-12-03T10:00:00.000Z' }],
    createdAt: '2026-12-03T10:00:00.000Z',
    updatedAt: '2026-12-03T10:00:00.000Z',
  }
}

export function issueBriefing(overrides: Partial<IssueBriefing> = {}): IssueBriefing {
  return {
    epicTitle: 'Role Cache',
    planTitle: 'Delivery Plan: Role Cache',
    deliverable: {
      code: 'D1.1',
      title: 'Build the store',
      milestoneCode: 'M1',
      acceptanceCriteria: ['The store opens an empty file.'],
      dependsOn: [],
      markdown: '#### D1.1: Build the store\n\n- The store opens an empty file.',
    },
    rules: '# task-creation\n\nThe rules for an issue.',
    approvedArtefacts: [
      { documentType: 'prd', markdown: `# PRD\n\n${'A long PRD. '.repeat(2000)}The last line.` },
    ],
    paths: [{ documentType: 'prd', path: 'planning/role-cache/PRD.md' }],
    comments: [],
    ...overrides,
  }
}
