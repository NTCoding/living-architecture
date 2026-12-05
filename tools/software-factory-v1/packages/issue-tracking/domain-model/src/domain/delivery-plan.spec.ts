import { describe, expect, it } from 'vitest'
import { DeliveryPlan } from '../index'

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

describe('DeliveryPlan', () => {
  it('matches milestone deliverables against tickets with change requests', () => {
    const groups = DeliveryPlan.fromMarkdown(SAMPLE_DELIVERY).matchTickets({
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

  it('lists deliverables that do not yet carry an issue number', () => {
    const unnumbered = DeliveryPlan.fromMarkdown(SAMPLE_DELIVERY).unnumberedDeliverables()

    expect(unnumbered).toStrictEqual([
      {
        milestoneCode: 'M1',
        code: 'D1.3',
        title: 'Unlinked Deliverable',
      },
    ])
  })

  it('writes each deliverable issue number at the end of its heading', () => {
    const markdown = [
      '# Epic',
      '',
      '### M1: Foundation',
      '',
      '#### D1.1: Build the store',
      '',
      '- Outcome: the store reads',
      '',
      '#### D1.2: Wire the adapter',
    ].join('\n')

    const annotated = DeliveryPlan.fromMarkdown(markdown).annotateDeliverablesWithIssueNumbers(
      new Map([
        ['D1.1', 505],
        ['D1.2', 506],
      ]),
    )

    expect(annotated).toContain('#### D1.1: Build the store (#505)')
    expect(annotated).toContain('#### D1.2: Wire the adapter (#506)')
    expect(annotated).toContain('### M1: Foundation')
    expect(annotated).toContain('- Outcome: the store reads')
  })

  it('preserves deliverable headings that already carry an issue number', () => {
    const markdown = [
      '### M1: Foundation',
      '#### D1.1: Build the store (#505)',
      '#### D1.2: Wire the adapter',
    ].join('\n')

    expect(
      DeliveryPlan.fromMarkdown(markdown).annotateDeliverablesWithIssueNumbers(
        new Map([['D1.1', 507]]),
      ),
    ).toStrictEqual(markdown)
  })

  it('leaves non-deliverable headings unchanged when annotating', () => {
    const markdown = ['### M1: Foundation', '#### Not a deliverable'].join('\n')

    expect(
      DeliveryPlan.fromMarkdown(markdown).annotateDeliverablesWithIssueNumbers(
        new Map([['D1.1', 507]]),
      ),
    ).toStrictEqual(markdown)
  })

  it('matches a heading through surrounding whitespace', () => {
    const annotated = DeliveryPlan.fromMarkdown(
      '  #### D1.1: Build the store  ',
    ).annotateDeliverablesWithIssueNumbers(new Map([['D1.1', 505]]))

    expect(annotated).toStrictEqual('  #### D1.1: Build the store   (#505)')
  })
})
