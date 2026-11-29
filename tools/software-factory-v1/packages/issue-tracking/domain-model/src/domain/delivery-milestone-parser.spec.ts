import { describe, expect, it } from 'vitest'
import { parseDeliveryMilestones } from '../index'

const SAMPLE_DELIVERY = `# Delivery Plan

### M1: Shell & Boards

#### D1.1: Living CAD shell (#501)

#### D1.2: Planning Board
- Issue: #502

#### D1.3: Unlinked Deliverable
- Issue: none

### M2: Collaboration

#### D2.1: TipTap Editor (#503)
`

describe('parseDeliveryMilestones', () => {
  it('parses milestone headings, deliverable issue refs, and joins tickets and PRs', () => {
    const groups = parseDeliveryMilestones({
      deliveryMarkdown: SAMPLE_DELIVERY,
      tickets: [
        {
          number: 501,
          title: 'Living CAD shell',
          state: 'closed',
          url: 'https://example.test/issues/501',
          labels: [],
          updatedAt: '2026-11-28T10:00:00.000Z',
        },
        {
          number: 502,
          title: 'Planning Board',
          state: 'open',
          url: 'https://example.test/issues/502',
          labels: [],
          updatedAt: '2026-11-28T10:00:00.000Z',
        },
      ],
      changeRequests: [
        {
          number: 602,
          title: 'feat: board',
          state: 'merged',
          isDraft: false,
          url: 'https://example.test/pull/602',
          linkedTicketNumbers: [502],
          updatedAt: '2026-11-28T10:05:00.000Z',
        },
      ],
    })

    expect(groups).toHaveLength(2)
    expect(groups[0]?.mergedCount).toBe(2)
    expect(groups[0]?.totalCount).toBe(3)
    expect(groups[1]?.deliverables[0]?.ticketNumber).toBe(503)
  })
})
