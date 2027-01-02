import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import { describe, expect, it } from 'vitest'
import { TicketsToBuild } from './tickets-to-build'

type Sources = Parameters<typeof TicketsToBuild.fromSources>[0]

const RUN: ExecutionRunSummary = {
  runId: 'issue-501-1',
  issueNumber: 501,
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 60,
  conversations: [],
  reviewFindings: [],
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-29T09:00:00.000Z',
}

function openTicket(number: number, ticket: Partial<TrackedTicket> = {}): TrackedTicket {
  return {
    number,
    title: `Ticket ${String(number)}`,
    state: 'open',
    url: `https://github.com/o/r/issues/${String(number)}`,
    milestoneTitle: 'phase-13',
    labels: [],
    assignees: [],
    updatedAt: '2026-11-29T09:00:00.000Z',
    ...ticket,
  }
}

function pullRequest(state: ChangeRequest['state'], ticketNumber: number): ChangeRequest {
  return {
    number: 612,
    title: 'Add AI extraction',
    state,
    isDraft: false,
    url: 'https://github.com/o/r/pull/612',
    linkedTicketNumbers: [ticketNumber],
    updatedAt: '2026-11-29T09:00:00.000Z',
  }
}

const PLAN: Sources['deliveryPlans'][number] = {
  epicSlug: 'phase-13',
  epicCode: 'EP-13',
  epicTitle: 'Phase 13',
  issueNumbers: [501, 502],
  deliverables: [
    { code: 'D1.1', title: 'Load the workflow', issueNumber: 501, dependsOn: [] },
    { code: 'D1.2', title: 'Write the log', issueNumber: 502, dependsOn: ['D1.1'] },
  ],
}

function ticketsFrom(sources: Partial<Sources>) {
  return TicketsToBuild.fromSources({
    deliveryPlans: [PLAN],
    openTickets: [openTicket(501), openTicket(502)],
    changeRequests: [],
    runs: [],
    ...sources,
  }).toSnapshot()
}

describe('TicketsToBuild', () => {
  it('recommends the first ticket that no other ticket blocks', () => {
    expect(ticketsFrom({})).toStrictEqual([
      {
        issueNumber: 501,
        title: 'Ticket 501',
        issueUrl: 'https://github.com/o/r/issues/501',
        epicSlug: 'phase-13',
        epicCode: 'EP-13',
        epicTitle: 'Phase 13',
        blockedBy: [],
        readiness: 'ready',
        takenBy: [],
        recommended: true,
      },
      {
        issueNumber: 502,
        title: 'Ticket 502',
        issueUrl: 'https://github.com/o/r/issues/502',
        epicSlug: 'phase-13',
        epicCode: 'EP-13',
        epicTitle: 'Phase 13',
        blockedBy: [{ issueNumber: 501, title: 'Ticket 501' }],
        readiness: 'blocked',
        takenBy: [],
        recommended: false,
      },
    ])
  })

  it.each([
    { situation: 'is closed', sources: { openTickets: [openTicket(502)] } },
    {
      situation: 'has a merged pull request',
      sources: { changeRequests: [pullRequest('merged', 501)] },
    },
  ])('is ready once the ticket that blocks it $situation', ({ sources }) => {
    expect(
      ticketsFrom(sources).map((ticket) => `${String(ticket.issueNumber)}: ${ticket.readiness}`),
    ).toStrictEqual(['502: ready'])
  })

  it('is blocked by the title of a deliverable without a ticket', () => {
    const [ticket] = ticketsFrom({
      deliveryPlans: [
        {
          ...PLAN,
          issueNumbers: [502],
          deliverables: [
            { code: 'D1.1', title: 'Load the workflow', dependsOn: [] },
            { code: 'D1.2', title: 'Write the log', issueNumber: 502, dependsOn: ['D1.1'] },
          ],
        },
      ],
      openTickets: [openTicket(502)],
    })

    expect(ticket).toMatchObject({
      issueNumber: 502,
      readiness: 'blocked',
      blockedBy: [{ title: 'Load the workflow' }],
    })
  })

  it('is blocked by every unfinished ticket that it depends on', () => {
    const tickets = ticketsFrom({
      deliveryPlans: [
        {
          ...PLAN,
          issueNumbers: [501, 502, 503],
          deliverables: [
            ...PLAN.deliverables,
            {
              code: 'D1.3',
              title: 'Skip a package',
              issueNumber: 503,
              dependsOn: ['D1.1', 'D1.2'],
            },
          ],
        },
      ],
      openTickets: [openTicket(501), openTicket(502), openTicket(503)],
    })

    expect(tickets.at(-1)?.blockedBy).toStrictEqual([
      { issueNumber: 501, title: 'Ticket 501' },
      { issueNumber: 502, title: 'Ticket 502' },
    ])
  })

  it('leaves out a ticket that the factory already worked on', () => {
    expect(ticketsFrom({ runs: [RUN] }).map((ticket) => ticket.issueNumber)).toStrictEqual([502])
  })

  it('is taken by its assignees with its open pull requests', () => {
    const tickets = ticketsFrom({
      openTickets: [openTicket(501, { assignees: ['octocat'] }), openTicket(502)],
      changeRequests: [pullRequest('open', 501)],
    })

    expect(tickets.at(-1)).toMatchObject({
      issueNumber: 501,
      readiness: 'taken',
      takenBy: ['octocat', 'PR #612'],
    })
  })

  it('contains a ticket of the epic that the plan does not mention', () => {
    const tickets = ticketsFrom({
      deliveryPlans: [{ ...PLAN, issueNumbers: [501, 502, 503] }],
      openTickets: [openTicket(503)],
    })

    expect(tickets).toStrictEqual([
      expect.objectContaining({ issueNumber: 503, epicSlug: 'phase-13', readiness: 'ready' }),
    ])
  })

  it('orders bugs before tech improvements before ideas after the ready tickets of epics', () => {
    const outsideEpics = { milestoneTitle: undefined }
    const tickets = ticketsFrom({
      openTickets: [
        openTicket(601, { ...outsideEpics, labels: ['idea'] }),
        openTicket(602, { ...outsideEpics, labels: ['tech improvement'] }),
        openTicket(603, { ...outsideEpics, labels: ['bug', 'idea'] }),
        openTicket(604, { ...outsideEpics, labels: ['question'] }),
        openTicket(501),
        openTicket(502),
      ],
    })

    expect(
      tickets.map((ticket) => `${String(ticket.issueNumber)} ${ticket.epicCode ?? 'no epic'}`),
    ).toStrictEqual(['501 EP-13', '603 no epic', '602 no epic', '601 no epic', '502 EP-13'])
  })

  it('recommends a ticket outside every epic when no ticket of an epic is ready', () => {
    const [ticket] = ticketsFrom({
      openTickets: [
        openTicket(501, { assignees: ['octocat'] }),
        openTicket(502),
        openTicket(603, { milestoneTitle: undefined, labels: ['bug'] }),
      ],
    })

    expect(ticket).toMatchObject({ issueNumber: 603, recommended: true })
  })

  it('recommends nothing when no ticket is ready', () => {
    const tickets = ticketsFrom({ openTickets: [openTicket(501, { assignees: ['octocat'] })] })

    expect(tickets.map((ticket) => ticket.recommended)).toStrictEqual([false])
  })
})
