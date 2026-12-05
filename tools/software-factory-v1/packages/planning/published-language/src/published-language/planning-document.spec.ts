import { describe, expect, it } from 'vitest'
import { DOCUMENT_STATUSES, PLANNING_DOCUMENT_TYPES, parsePlanningDocumentSnapshot } from '../index'

describe('PlanningDocumentSnapshot', () => {
  it('exposes six planning document types', () => {
    expect(PLANNING_DOCUMENT_TYPES).toHaveLength(6)
  })

  it('exposes draft, approved, missing document statuses', () => {
    expect(DOCUMENT_STATUSES).toStrictEqual(['draft', 'approved', 'missing'])
  })

  it('parses a valid PlanningDocumentSnapshot payload', () => {
    const parsed = parsePlanningDocumentSnapshot({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      title: 'PRD',
      markdown: '# PRD',
      revision: 'abc123',
      status: 'draft',
      updatedAt: '2026-11-28T10:06:00.000Z',
    })

    expect(parsed.success).toBe(true)
  })

  it('rejects a PlanningDocumentSnapshot with an invalid epicSlug', () => {
    const parsed = parsePlanningDocumentSnapshot({
      epicSlug: 'BAD SLUG',
      docType: 'prd',
      title: 'PRD',
      markdown: '# PRD',
      revision: 'abc123',
      status: 'draft',
      updatedAt: '2026-11-28T10:06:00.000Z',
    })

    expect(parsed.success).toBe(false)
  })
})
