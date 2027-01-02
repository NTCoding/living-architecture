import { describe, expect, it } from 'vitest'
import { AgentEditNotice } from '../index'

describe('AgentEditNotice', () => {
  it('stays acknowledged when it is acknowledged a second time', () => {
    const notice = AgentEditNotice.fromNewNotice({
      id: 'E-01',
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      kind: 'applied',
      summary: 'Updated section',
      nowIso: '2026-11-28T10:00:00.000Z',
    })

    expect(notice.acknowledge().acknowledge().toSnapshot().acknowledged).toBe(true)
  })
})
