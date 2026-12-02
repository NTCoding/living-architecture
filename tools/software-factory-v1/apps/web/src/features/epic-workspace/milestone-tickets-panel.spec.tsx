import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { FactoryMilestoneTicketsData } from '../../runtime/factory-client'
import { MilestoneTicketsPanel } from './milestone-tickets-panel'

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

describe('milestone tickets panel tracker status', () => {
  it('puts the tracker status and its counts on a card instead of the page background', () => {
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

  it('keeps the degraded tracker status on the same card as its counts', () => {
    renderPanel({ status: 'unavailable', reason: 'gh auth required' })

    const status = screen.getByText('GITHUB · DEGRADED')

    expect(status.closest('.cad-glass-panel')).not.toBeNull()
    expect(status.parentElement?.textContent).toBe('GITHUB · DEGRADED 0 milestones · 0 PRs')
  })
})
