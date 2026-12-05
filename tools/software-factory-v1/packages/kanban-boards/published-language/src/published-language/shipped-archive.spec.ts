import { describe, expect, it } from 'vitest'
import { parseShippedArchive } from '../index'

describe('parseShippedArchive', () => {
  it('parses a valid ShippedArchive payload', () => {
    const archive = {
      epics: [
        {
          slug: 'epic-a',
          code: 'EP-01',
          title: 'Epic A',
          summary: 'Summary',
          mergedTicketCount: 2,
          totalTicketCount: 2,
          updatedAt: '2026-11-29T09:00:00.000Z',
        },
      ],
    }

    expect(parseShippedArchive(archive)).toStrictEqual({ success: true, data: archive })
  })

  it('rejects a ShippedArchive with non-string epic slug', () => {
    const parsed = parseShippedArchive({ epics: [{ slug: 1 }] })

    expect(parsed.success).toBe(false)
  })
})
