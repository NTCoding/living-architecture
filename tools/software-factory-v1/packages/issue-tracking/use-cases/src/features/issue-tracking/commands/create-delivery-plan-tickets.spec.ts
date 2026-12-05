import { describe, expect, it } from 'vitest'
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

class RecordingDeliveryTicketCreator {
  readonly drafts: DeliveryTicketDraft[] = []

  readonly create = async (draft: DeliveryTicketDraft): Promise<TrackedTicket> => {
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
  readonly recorder: RecordingDeliveryTicketCreator
}> {
  const recorder = new RecordingDeliveryTicketCreator()
  const result = await new CreateDeliveryPlanTickets(recorder.create).execute(input)
  return { result, recorder }
}

describe('CreateDeliveryPlanTickets', () => {
  it('asks the tracker for one issue per unnumbered deliverable, in document order', async () => {
    const { recorder } = await runCreation(DELIVERY_INPUT)

    expect(recorder.drafts).toStrictEqual([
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

  it('returns each newly created ticket number in order', async () => {
    const { result } = await runCreation(DELIVERY_INPUT)

    expect(result.createdTickets.map((ticket) => ticket.number)).toStrictEqual([901, 902, 903])
  })

  it('appends created ticket numbers to the epic issue number list', async () => {
    const { result } = await runCreation(DELIVERY_INPUT)

    expect(result.githubIssueNumbers).toStrictEqual([701, 901, 902, 903])
  })

  it('opens nothing the second time it runs over the delivery document it wrote', async () => {
    const first = await runCreation(DELIVERY_INPUT)
    const recorder = new RecordingDeliveryTicketCreator()
    const second = await new CreateDeliveryPlanTickets(recorder.create).execute({
      ...DELIVERY_INPUT,
      deliveryMarkdown: first.result.deliveryMarkdown,
      recordedIssueNumbers: first.result.githubIssueNumbers,
    })

    expect(recorder.drafts).toStrictEqual([])
    expect(second.createdTickets).toStrictEqual([])
    expect(second.deliveryMarkdown).toStrictEqual(first.result.deliveryMarkdown)
    expect(second.githubIssueNumbers).toStrictEqual([701, 901, 902, 903])
  })

  it('reads a number written below a deliverable heading as an existing ticket', async () => {
    const { result, recorder } = await runCreation({
      ...DELIVERY_INPUT,
      deliveryMarkdown: '### M1: Foundation\n\n#### D1.1: Build the store\n\n- Issue: #704\n',
      recordedIssueNumbers: [704],
    })

    expect(recorder.drafts).toStrictEqual([])
    expect(result.githubIssueNumbers).toStrictEqual([704])
  })
})
