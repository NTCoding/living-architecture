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

    const status = screen.getByText('GITHUB · DEGRADED')

    expect(status.closest('.cad-glass-panel')).not.toBeNull()
    expect(status.parentElement?.textContent).toBe('GITHUB · DEGRADED 0 milestones · 0 PRs')
  })
})
