import type { AllEpicsCard } from '@software-factory/kanban-boards-published-language'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EpicCard, isReadyToShip, type EpicCardProps } from './epic-card'

const EPIC: AllEpicsCard = {
  slug: 'role-check-cache',
  code: 'EP-14',
  title: 'Role Check Cache',
  summary: 'Check only the packages that changed.',
  column: 'in-progress',
  stage: 'planning-complete',
  openThreadCount: 0,
  mergedTicketCount: 2,
  totalTicketCount: 6,
  activeRunCount: 0,
  waitingTicketCount: 0,
  updatedAt: '2026-11-29T09:00:00.000Z',
}

const ALL_MERGED: AllEpicsCard = { ...EPIC, mergedTicketCount: 6 }

const PLANNING: AllEpicsCard = {
  ...EPIC,
  column: 'planning',
  stage: 'prd',
  mergedTicketCount: 0,
  totalTicketCount: 0,
}

function renderCard(epic: AllEpicsCard, props: Partial<EpicCardProps> = {}): HTMLElement {
  render(<EpicCard epic={epic} ticketsKnown agentIsAbsent={false} onOpen={vi.fn()} {...props} />)
  return screen.getByRole('button')
}

describe('EpicCard', () => {
  it.each([
    { epic: { ...PLANNING, request: 'questions' as const }, label: 'Questions for you' },
    { epic: { ...PLANNING, request: 'review' as const }, label: 'Ready for your review' },
    { epic: { ...EPIC, waitingTicketCount: 1 }, label: '1 ticket waits for you' },
    { epic: { ...ALL_MERGED, waitingTicketCount: 2 }, label: '2 tickets wait for you' },
    { epic: ALL_MERGED, label: 'Ready to ship' },
  ])('shows “$label” when that is what the person has to do next', ({ epic, label }) => {
    renderCard(epic)

    expect(screen.getByText(label)).toHaveAttribute('data-tone', 'amber')
  })

  it('says that the epic waits for an agent when it is planned while no agent is connected', () => {
    const card = renderCard(PLANNING, { agentIsAbsent: true })

    expect(card).toHaveTextContent('Waiting for an agent')
  })

  it.each([
    { situation: 'is in progress while no agent is connected', epic: EPIC, agentIsAbsent: true },
    { situation: 'is planned while an agent is connected', epic: PLANNING, agentIsAbsent: false },
  ])('asks for nothing when the epic $situation', ({ epic, agentIsAbsent }) => {
    const card = renderCard(epic, { agentIsAbsent })

    expect(card.querySelector('[data-tone]')).toBeNull()
  })

  it.each([
    { epic: PLANNING, progress: 'PRD, Stage 3 of 7' },
    { epic: EPIC, progress: 'Tickets, 2 of 6 merged' },
  ])('shows the progress “$progress”', ({ epic, progress }) => {
    renderCard(epic)

    expect(screen.getByRole('progressbar', { name: progress })).toHaveAttribute('value', '2')
  })

  it('claims nothing about merged tickets while the factory can’t read GitHub', () => {
    const card = renderCard(ALL_MERGED, { ticketsKnown: false })

    expect(screen.getByRole('progressbar', { name: 'Tickets, 6 tickets' })).toHaveAttribute(
      'value',
      '0',
    )
    expect(card).not.toHaveTextContent('Ready to ship')
  })

  it.each([
    { openThreadCount: 1, text: '1 open comment' },
    { openThreadCount: 3, text: '3 open comments' },
  ])('shows “$text” when the epic has $openThreadCount', ({ openThreadCount, text }) => {
    renderCard({ ...EPIC, openThreadCount })

    expect(screen.getByText(text)).toBeVisible()
  })

  it('leaves out the comments when none is open', () => {
    expect(renderCard(EPIC)).not.toHaveTextContent(/open comment/)
  })

  it('opens the epic when the person presses the card', async () => {
    const user = userEvent.setup()
    const onOpen = vi.fn()

    await user.click(renderCard(EPIC, { onOpen }))

    expect(onOpen).toHaveBeenCalledTimes(1)
  })
})

describe('isReadyToShip', () => {
  it.each([
    { situation: 'every ticket is merged', epic: ALL_MERGED, ready: true },
    { situation: 'a ticket is still open', epic: EPIC, ready: false },
    {
      situation: 'the epic is in the backlog',
      epic: { ...ALL_MERGED, column: 'backlog' as const },
      ready: false,
    },
    {
      situation: 'the epic has no tickets',
      epic: { ...EPIC, mergedTicketCount: 0, totalTicketCount: 0 },
      ready: false,
    },
  ])('is $ready when $situation', ({ epic, ready }) => {
    expect(isReadyToShip(epic)).toBe(ready)
  })
})
