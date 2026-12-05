import { describe, expect, it } from 'vitest'
import { AGENT_EDIT_KINDS, parseAgentEditNoticeSnapshot } from '../index'

describe('AgentEditNoticeSnapshot', () => {
  it('exposes applied alongside proposed agent edit kinds', () => {
    expect(AGENT_EDIT_KINDS).toStrictEqual(['applied', 'proposed'])
  })

  it('parses a valid AgentEditNoticeSnapshot payload', () => {
    const edit = parseAgentEditNoticeSnapshot({
      id: 'e-01',
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      kind: 'applied',
      summary: 'Locked in uniform 5px corners.',
      createdAt: '2026-11-28T10:06:00.000Z',
      acknowledged: false,
    })

    expect(edit.success).toBe(true)
  })

  it('rejects an AgentEditNoticeSnapshot with an unknown edit kind', () => {
    const invalid = parseAgentEditNoticeSnapshot({
      id: 'e-01',
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      kind: 'reverted',
      summary: 'Reverted section.',
      createdAt: '2026-11-28T10:06:00.000Z',
      acknowledged: false,
    })

    expect(invalid.success).toBe(false)
  })
})
