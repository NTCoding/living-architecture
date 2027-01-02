import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { FactoryMilestoneTicketsData } from '../../runtime/factory-client'
import { MilestoneTicketsPanel } from './milestone-tickets-panel'

const DRAFT_PULL_REQUEST: FactoryMilestoneTicketsData['changeRequests'][number] = {
  number: 99,
  title: 'Draft PR',
  state: 'open',
  isDraft: true,
  url: 'https://example.test/pr/99',
  linkedTicketNumbers: [501],
  reviewDecision: 'changes-requested',
  updatedAt: '2026-11-01T00:00:00.000Z',
}

const TICKET_WITHOUT_MILESTONE: FactoryMilestoneTicketsData['unassignedTickets'][number] = {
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
  render(<MilestoneTicketsPanel data={ticketsData(availability)} loading={false} />)
}

describe('MilestoneTicketsPanel', () => {
  it('says the milestones and issues are loading while they load', () => {
    render(<MilestoneTicketsPanel data={undefined} loading />)

    expect(screen.getByText('LOADING GITHUB MILESTONES & ISSUES…')).toBeInTheDocument()
  })

  it('says why GitHub is unavailable in an alert', () => {
    renderPanel({ status: 'unavailable', reason: 'gh auth required' })

    expect(screen.getByRole('alert')).toHaveTextContent('gh auth required')
  })

  it('counts no merged tickets while GitHub is unavailable', () => {
    render(
      <MilestoneTicketsPanel
        loading={false}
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

    expect(screen.getByText('Tickets: 1')).toBeInTheDocument()
    expect(screen.queryByText('0/1 MERGED')).not.toBeInTheDocument()
  })

  it('lists a ticket that belongs to no milestone while GitHub is unavailable', () => {
    render(
      <MilestoneTicketsPanel
        loading={false}
        data={{
          ...ticketsData({ status: 'unavailable', reason: 'gh auth required' }),
          changeRequests: [DRAFT_PULL_REQUEST],
          unassignedTickets: [TICKET_WITHOUT_MILESTONE],
        }}
      />,
    )

    expect(screen.getByText('Orphan issue')).toBeInTheDocument()
  })

  it('says when an agent creates the tickets while there are none', () => {
    renderPanel({ status: 'available' })

    expect(
      screen.getByText('An agent creates them after you approve the delivery plan.'),
    ).toBeInTheDocument()
  })

  it.each([
    { ticketNumber: undefined, label: 'NO TICKET YET' },
    { ticketNumber: 501, label: 'STATUS UNKNOWN' },
  ])('labels a deliverable as "$label" without its ticket', ({ ticketNumber, label }) => {
    render(
      <MilestoneTicketsPanel
        loading={false}
        data={{
          ...ticketsData({ status: 'available' }),
          milestones: [
            {
              code: 'M1',
              title: 'Foundations',
              mergedCount: 0,
              totalCount: 1,
              deliverables: [
                { code: 'D1.1', title: 'List the domains', ticketNumber, changeRequests: [] },
              ],
            },
          ],
        }}
      />,
    )

    expect(screen.getByText(label)).toBeInTheDocument()
  })

  it('links the open ticket of a deliverable to its place on the board', () => {
    render(
      <MilestoneTicketsPanel
        loading={false}
        data={{
          ...ticketsData({ status: 'available' }),
          milestones: [
            {
              code: 'M1',
              title: 'Foundations',
              mergedCount: 0,
              totalCount: 1,
              deliverables: [
                {
                  code: 'D1.1',
                  title: 'List the domains',
                  ticketNumber: 501,
                  ticket: TICKET_WITHOUT_MILESTONE,
                  changeRequests: [],
                },
              ],
            },
          ],
        }}
      />,
    )

    expect(screen.getByRole('link', { name: 'Show issue #501 on the board' })).toHaveAttribute(
      'href',
      '/in-progress?issue=501',
    )
  })

  it.each([
    { state: 'open', label: 'PR #99 · CHANGES REQUESTED' },
    { state: 'merged', label: 'PR #99 · MERGED' },
    { state: 'closed', label: 'PR #99 · CLOSED' },
  ] as const)('labels a pull request that is $state as "$label"', ({ state, label }) => {
    render(
      <MilestoneTicketsPanel
        loading={false}
        data={{
          ...ticketsData({ status: 'available' }),
          milestones: [
            {
              code: 'M1',
              title: 'First milestone',
              mergedCount: 0,
              totalCount: 1,
              deliverables: [
                {
                  code: 'D1.0',
                  title: 'First deliverable',
                  ticketNumber: 501,
                  ticket: TICKET_WITHOUT_MILESTONE,
                  changeRequests: [{ ...DRAFT_PULL_REQUEST, state }],
                },
              ],
            },
          ],
        }}
      />,
    )

    expect(screen.getByText(label)).toBeInTheDocument()
  })

  it('draws the tracker status on the same glass panel as its counts', () => {
    renderPanel({ status: 'available' })

    const status = screen.getByText('GITHUB ISSUE TRACKER · CONNECTED')

    expect(status.closest('.cad-glass-panel')).not.toBeNull()
    expect(screen.getByText('0 milestones · 0 PRs').closest('.cad-glass-panel')).toBe(
      status.closest('.cad-glass-panel'),
    )
  })

  it('separates the tracker status from its counts with a space in the text layer', () => {
    renderPanel({ status: 'available' })

    const status = screen.getByText('GITHUB ISSUE TRACKER · CONNECTED')

    expect(status.parentElement?.textContent).toBe(
      'GITHUB ISSUE TRACKER · CONNECTED 0 milestones · 0 PRs',
    )
  })

  it('reads the degraded tracker status in one line with its counts', () => {
    renderPanel({ status: 'unavailable', reason: 'gh auth required' })

    const status = screen.getByText('GITHUB · NOT CONNECTED')

    expect(status.closest('.cad-glass-panel')).not.toBeNull()
    expect(status.parentElement?.textContent).toBe('GITHUB · NOT CONNECTED 0 milestones')
  })
})
