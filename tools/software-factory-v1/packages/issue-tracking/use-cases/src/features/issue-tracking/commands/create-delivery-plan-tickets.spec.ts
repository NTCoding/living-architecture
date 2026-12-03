import { describe, expect, it } from 'vitest'
import type { DeliveryTicketCreationPort } from '@software-factory/issue-tracking-domain-model'
import type {
  DeliveryTicketDraft,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import {
  CreateDeliveryPlanTickets,
  type CreateDeliveryPlanTicketsInput,
  type CreateDeliveryPlanTicketsResult,
} from './create-delivery-plan-tickets'

const DELIVERY_INPUT: CreateDeliveryPlanTicketsInput = {
  epicSlug: 'delivery-ready-epic',
  deliveryMarkdown: [
    '# Delivery ready epic',
    '',
    '## Milestones and deliverables',
    '',
    '### M1: Foundation',
    '',
    '#### D1.1: Build the store',
    '',
    '- Outcome: the store reads',
    '',
    '#### D1.2: Wire the adapter',
    '',
    '### M2: Rollout',
    '',
    '#### D2.1: Ship it',
  ].join('\n'),
  milestoneTitle: 'delivery-ready-epic',
  labels: ['factory'],
  recordedIssueNumbers: [701],
  nowIso: '2026-12-03T10:00:00.000Z',
}

class RecordingDeliveryTicketPort implements DeliveryTicketCreationPort {
  readonly drafts: DeliveryTicketDraft[] = []

  async createDeliveryTicket(draft: DeliveryTicketDraft): Promise<TrackedTicket> {
    this.drafts.push(draft)
    const number = 900 + this.drafts.length
    return {
      number,
      title: draft.title,
      state: 'open',
      url: `https://github.com/NTCoding/living-architecture/issues/${String(number)}`,
      milestoneTitle: draft.milestoneTitle,
      labels: draft.labels,
      updatedAt: draft.requestedAt,
    }
  }
}

async function runCreation(input: CreateDeliveryPlanTicketsInput): Promise<{
  readonly result: CreateDeliveryPlanTicketsResult
  readonly port: RecordingDeliveryTicketPort
}> {
  const port = new RecordingDeliveryTicketPort()
  const result = await new CreateDeliveryPlanTickets(port).execute(input)
  return { result, port }
}

describe('CreateDeliveryPlanTickets', () => {
  it('asks the tracker for one issue per unnumbered deliverable, in document order', async () => {
    const { port } = await runCreation(DELIVERY_INPUT)

    expect(port.drafts).toStrictEqual([
      {
        title: 'D1.1: Build the store',
        body: 'Deliverable D1.1 of milestone M1.\n\nEpic: delivery-ready-epic',
        milestoneTitle: 'delivery-ready-epic',
        labels: ['factory'],
        requestedAt: '2026-12-03T10:00:00.000Z',
      },
      {
        title: 'D1.2: Wire the adapter',
        body: 'Deliverable D1.2 of milestone M1.\n\nEpic: delivery-ready-epic',
        milestoneTitle: 'delivery-ready-epic',
        labels: ['factory'],
        requestedAt: '2026-12-03T10:00:00.000Z',
      },
      {
        title: 'D2.1: Ship it',
        body: 'Deliverable D2.1 of milestone M2.\n\nEpic: delivery-ready-epic',
        milestoneTitle: 'delivery-ready-epic',
        labels: ['factory'],
        requestedAt: '2026-12-03T10:00:00.000Z',
      },
    ])
  })

  it('writes each created number beside its deliverable heading', async () => {
    const { result } = await runCreation(DELIVERY_INPUT)

    expect(result.deliveryMarkdown).toContain('#### D1.1: Build the store (#901)')
    expect(result.deliveryMarkdown).toContain('#### D1.2: Wire the adapter (#902)')
    expect(result.deliveryMarkdown).toContain('#### D2.1: Ship it (#903)')
    expect(result.deliveryMarkdown).toContain('- Outcome: the store reads')
  })

  it('reports the created tickets and the epic issue numbers they join', async () => {
    const { result } = await runCreation(DELIVERY_INPUT)

    expect(result.createdTickets.map((ticket) => ticket.number)).toStrictEqual([901, 902, 903])
    expect(result.githubIssueNumbers).toStrictEqual([701, 901, 902, 903])
  })

  it('opens nothing the second time it runs over the delivery document it wrote', async () => {
    const first = await runCreation(DELIVERY_INPUT)
    const port = new RecordingDeliveryTicketPort()
    const second = await new CreateDeliveryPlanTickets(port).execute({
      ...DELIVERY_INPUT,
      deliveryMarkdown: first.result.deliveryMarkdown,
      recordedIssueNumbers: first.result.githubIssueNumbers,
    })

    expect(port.drafts).toStrictEqual([])
    expect(second.createdTickets).toStrictEqual([])
    expect(second.deliveryMarkdown).toStrictEqual(first.result.deliveryMarkdown)
    expect(second.githubIssueNumbers).toStrictEqual([701, 901, 902, 903])
  })

  it('reads a number written below a deliverable heading as an existing ticket', async () => {
    const { result, port } = await runCreation({
      ...DELIVERY_INPUT,
      deliveryMarkdown: '### M1: Foundation\n\n#### D1.1: Build the store\n\n- Issue: #704\n',
      recordedIssueNumbers: [704],
    })

    expect(port.drafts).toStrictEqual([])
    expect(result.githubIssueNumbers).toStrictEqual([704])
  })
})
