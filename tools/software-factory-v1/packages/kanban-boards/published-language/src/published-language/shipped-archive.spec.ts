import { describe, expect, it } from 'vitest'
import { parseShippedArchive } from './shipped-archive'

describe('parseShippedArchive', () => {
  it('returns the epics of a valid archive', () => {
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

  it('rejects an archive with an epic whose slug is a number', () => {
    const parsed = parseShippedArchive({ epics: [{ slug: 1 }] })

    expect(parsed.success).toBe(false)
  })

  it('keeps the reason why there is no connection to GitHub', () => {
    const archive = {
      epics: [],
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    }

    expect(parseShippedArchive(archive)).toStrictEqual({ success: true, data: archive })
  })
})
