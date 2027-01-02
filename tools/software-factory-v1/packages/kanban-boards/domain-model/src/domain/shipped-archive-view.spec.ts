import type { EpicSummary } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { ShippedArchiveView } from './shipped-archive-view'

const SHIPPED_EPIC: EpicSummary = {
  slug: 'phase-12',
  code: 'EP-11',
  title: 'Phase 12',
  summary: 'Done.',
  stage: 'planning-complete',
  archiveState: 'shipped',
  openThreadCount: 0,
  unreadAgentEditCount: 0,
  activeDocType: 'delivery',
  githubIssueNumbers: [380, 381],
  updatedAt: '2026-11-15T10:00:00.000Z',
}

describe('ShippedArchiveView', () => {
  it('contains the merged tickets with the total tickets of a shipped epic', () => {
    const archive = ShippedArchiveView.fromSources({
      epics: [SHIPPED_EPIC],
      tickets: [
        {
          number: 380,
          title: 'Done',
          state: 'closed',
          url: 'https://example.test/issues/380',
          labels: [],
          assignees: [],
          updatedAt: '2026-11-15T10:00:00.000Z',
        },
      ],
      changeRequests: [],
    })

    expect(archive.toSnapshot()).toStrictEqual({
      epics: [
        {
          slug: 'phase-12',
          code: 'EP-11',
          title: 'Phase 12',
          summary: 'Done.',
          mergedTicketCount: 1,
          totalTicketCount: 2,
          updatedAt: '2026-11-15T10:00:00.000Z',
        },
      ],
    })
  })

  it('leaves out an active epic', () => {
    const archive = ShippedArchiveView.fromSources({
      epics: [{ ...SHIPPED_EPIC, archiveState: 'active' }],
      tickets: [],
      changeRequests: [],
    })

    expect(archive.toSnapshot()).toStrictEqual({ epics: [] })
  })

  it('contains only the first epic when it is limited to 1', () => {
    const archive = ShippedArchiveView.fromSources({
      epics: [SHIPPED_EPIC, { ...SHIPPED_EPIC, slug: 'phase-11' }],
      tickets: [],
      changeRequests: [],
    }).limitedTo(1)

    expect(archive.toSnapshot().epics.map((epic) => epic.slug)).toStrictEqual(['phase-12'])
  })

  it('keeps the reason why there is no connection to the tracker when it is limited', () => {
    const archive = ShippedArchiveView.fromSources({
      epics: [SHIPPED_EPIC],
      tickets: [],
      changeRequests: [],
      issueTrackerUnavailableReason: 'Issue tracker is unavailable: no network',
    }).limitedTo(1)

    expect(archive.toSnapshot().issueTrackerUnavailableReason).toBe(
      'Issue tracker is unavailable: no network',
    )
  })
})
