import type {
  ChangeRequest,
  MilestoneTicketItem,
} from '@software-factory/issue-tracking-published-language'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import type { FactoryMilestoneTicketsData } from '../../runtime/factory-client'
import { hasTickets, MilestoneTicketsPanel } from './milestone-tickets-panel'

const DRAFT_PULL_REQUEST: ChangeRequest = {
  number: 99,
  title: 'Draft PR',
  state: 'open',
  isDraft: true,
  url: 'https://example.test/pr/99',
  linkedTicketNumbers: [501],
  reviewDecision: 'changes-requested',
  updatedAt: '2026-11-01T00:00:00.000Z',
}

const OPEN_TICKET: FactoryMilestoneTicketsData['unassignedTickets'][number] = {
  number: 501,
  title: 'Orphan issue',
  state: 'open',
  url: 'https://example.test/issues/501',
  labels: [],
  assignees: [],
  updatedAt: '2026-11-01T00:00:00.000Z',
}

function ticketsData(
  availability: FactoryMilestoneTicketsData['availability'],
): FactoryMilestoneTicketsData {
  return {
    epicSlug: 'cross-repo-graph-linking',
    deliveryPlan: 'present',
    availability,
    milestones: [],
    unassignedTickets: [],
    changeRequests: [],
  }
}

function renderPanel(availability: FactoryMilestoneTicketsData['availability']): void {
  render(
    <MilestoneTicketsPanel data={ticketsData(availability)} loading={false} canImplement={false} />,
  )
}

function milestoneWith(item: Partial<MilestoneTicketItem>): FactoryMilestoneTicketsData {
  return {
    ...ticketsData({ status: 'available' }),
    milestones: [
      {
        code: 'M1',
        title: 'Foundation',
        mergedCount: 0,
        totalCount: 1,
        deliverables: [{ code: 'D1.1', title: 'List the domains', changeRequests: [], ...item }],
      },
    ],
  }
}

function renderDeliverable(
  item: Partial<MilestoneTicketItem>,
  { canImplement }: { readonly canImplement: boolean } = { canImplement: true },
): void {
  render(
    <MemoryRouter>
      <MilestoneTicketsPanel
        data={milestoneWith(item)}
        loading={false}
        canImplement={canImplement}
      />
    </MemoryRouter>,
  )
}

describe('MilestoneTicketsPanel', () => {
  it('shows that the tickets are loading while they load', () => {
    render(<MilestoneTicketsPanel data={undefined} loading canImplement={false} />)

    expect(screen.getByText('Loading the tickets')).toBeInTheDocument()
  })

  it('shows in an alert why GitHub is unavailable', () => {
    renderPanel({ status: 'unavailable', reason: 'gh auth required' })

    expect(screen.getByRole('alert')).toHaveTextContent('gh auth required')
  })

  it('counts no merged tickets while GitHub is unavailable', () => {
    render(
      <MilestoneTicketsPanel
        loading={false}
        canImplement={false}
        data={{
          ...ticketsData({ status: 'unavailable', reason: 'gh auth required' }),
          milestones: [
            {
              code: 'M1',
              title: 'Foundation',
              mergedCount: 0,
              totalCount: 1,
              deliverables: [
                { code: 'D1.1', title: 'Store the facts', ticketNumber: 501, changeRequests: [] },
              ],
            },
          ],
        }}
      />,
    )

    expect(screen.getByText('M1: Foundation')).toBeInTheDocument()
    expect(screen.queryByText(/merged/)).not.toBeInTheDocument()
  })

  it('lists a ticket that belongs to no milestone while GitHub is unavailable', () => {
    render(
      <MilestoneTicketsPanel
        loading={false}
        canImplement={false}
        data={{
          ...ticketsData({ status: 'unavailable', reason: 'gh auth required' }),
          changeRequests: [DRAFT_PULL_REQUEST],
          unassignedTickets: [OPEN_TICKET],
        }}
      />,
    )

    expect(screen.getByText('Orphan issue')).toBeInTheDocument()
  })

  it('links the open ticket of a deliverable to its place on the board', () => {
    renderDeliverable({ ticketNumber: 501, ticket: OPEN_TICKET })

    expect(screen.getByRole('link', { name: 'Implement' })).toHaveAttribute(
      'href',
      '/in-progress?issue=501',
    )
  })

  it('links to the progress of a ticket that has a pull request', () => {
    renderDeliverable({
      ticketNumber: 501,
      ticket: OPEN_TICKET,
      changeRequests: [DRAFT_PULL_REQUEST],
    })

    expect(screen.getByRole('link', { name: 'See the progress' })).toHaveAttribute(
      'href',
      '/in-progress?issue=501',
    )
  })

  it.each([
    { moment: 'is closed', item: { ticket: { ...OPEN_TICKET, state: 'closed' as const } } },
    { moment: 'does not exist yet', item: {} },
  ])('offers no work on a ticket that $moment', ({ item }) => {
    renderDeliverable(item)

    expect(screen.queryByRole('link', { name: /Implement|progress/ })).not.toBeInTheDocument()
  })

  it('offers no work until the person has approved the tickets', () => {
    renderDeliverable({ ticketNumber: 501, ticket: OPEN_TICKET }, { canImplement: false })

    expect(screen.getByRole('link', { name: '#501' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Implement' })).not.toBeInTheDocument()
  })

  it.each([
    { moment: 'nobody created', item: {}, text: 'Not created yet' },
    { moment: 'GitHub does not return', item: { ticketNumber: 501 }, text: '#501' },
  ])('shows “$text” for a ticket that $moment', ({ item, text }) => {
    renderDeliverable(item)

    expect(screen.getByText(text)).toBeInTheDocument()
  })

  it.each<{ pullRequest: Partial<ChangeRequest>; label: string }>([
    { pullRequest: { state: 'merged' }, label: 'Merged' },
    { pullRequest: { state: 'closed' }, label: 'Closed' },
    { pullRequest: { reviewDecision: 'approved' }, label: 'Ready for your review' },
    { pullRequest: { reviewDecision: 'changes-requested' }, label: 'Changes requested' },
    { pullRequest: { reviewDecision: 'review-required' }, label: 'Needs a review' },
    { pullRequest: { reviewDecision: undefined }, label: 'Open' },
  ])('labels a pull request $pullRequest as “$label”', ({ pullRequest, label }) => {
    renderDeliverable({ changeRequests: [{ ...DRAFT_PULL_REQUEST, ...pullRequest }] })

    expect(screen.getByRole('link', { name: '#99' }).parentElement).toHaveTextContent(label)
  })

  it('counts the merged tickets of a milestone', () => {
    renderDeliverable({ ticketNumber: 501, ticket: OPEN_TICKET })

    expect(screen.getByText('0 of 1 merged')).toBeInTheDocument()
  })

  it('explains where the tickets come from while there are none', () => {
    renderPanel({ status: 'available' })

    expect(screen.getByText('No tickets yet')).toBeInTheDocument()
  })
})

describe('hasTickets', () => {
  it.each([
    { moment: 'nothing is loaded', data: undefined, expected: false },
    { moment: 'no deliverable has a ticket', data: milestoneWith({}), expected: false },
    { moment: 'a deliverable has one', data: milestoneWith({ ticketNumber: 501 }), expected: true },
  ])('returns $expected when $moment', ({ data, expected }) => {
    expect(hasTickets(data)).toBe(expected)
  })
})
