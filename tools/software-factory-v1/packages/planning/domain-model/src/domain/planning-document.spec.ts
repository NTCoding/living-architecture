import { describe, expect, it } from 'vitest'
import { DocumentRevisionConflictError, PlanningDocument } from '../index'

describe('PlanningDocument', () => {
  it('preserves existing status when writeNextRevision omits status', () => {
    const doc = PlanningDocument.fromMarkdown({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      markdown: '# Initial',
      status: 'draft',
      updatedAt: '2026-11-28T10:00:00.000Z',
    })
    const updated = doc.writeNextRevision({
      markdown: '# Updated',
      expectedRevision: doc.toSnapshot().revision,
      status: 'approved',
      updatedAt: '2026-11-28T10:05:00.000Z',
    })
    const keptStatus = updated.writeNextRevision({
      markdown: '# Updated Again',
      expectedRevision: updated.toSnapshot().revision,
      updatedAt: '2026-11-28T10:06:00.000Z',
    })

    expect(keptStatus.toSnapshot().status).toBe('approved')
  })

  it('throws DocumentRevisionConflictError when writeNextRevision receives a stale revision', () => {
    const doc = PlanningDocument.fromMarkdown({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      markdown: '# Initial',
      status: 'draft',
      updatedAt: '2026-11-28T10:00:00.000Z',
    })

    expect(() =>
      doc.writeNextRevision({
        markdown: '# Conflict',
        expectedRevision: 'stale-revision',
        updatedAt: '2026-11-28T10:07:00.000Z',
      }),
    ).toThrow(DocumentRevisionConflictError)
  })

  it.each([
    { status: 'missing', written: false },
    { status: 'draft', written: true },
    { status: 'approved', written: true },
  ] as const)('counts a $status document as written: $written', ({ status, written }) => {
    const document = PlanningDocument.fromMarkdown({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      markdown: '# PRD',
      status,
      updatedAt: '2026-11-28T10:00:00.000Z',
    })

    expect(document.isWritten()).toBe(written)
  })
})
