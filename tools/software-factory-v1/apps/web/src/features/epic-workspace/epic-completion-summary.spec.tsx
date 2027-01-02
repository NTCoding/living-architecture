import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EpicCompletionSummary, type EpicCompletionSummaryProps } from './epic-completion-summary'

function milestoneWith(mergedCount = 0, totalCount = 0) {
  return { code: 'M1', title: 'Milestone', deliverables: [], mergedCount, totalCount }
}

function renderSummary(props: Partial<EpicCompletionSummaryProps> = {}) {
  render(
    <EpicCompletionSummary
      epicSlug="invoice-export"
      shipped={false}
      busy={false}
      onShip={vi.fn()}
      {...props}
    />,
  )
  return within(screen.getByRole('region', { name: 'Planning completion summary' }))
}

describe('EpicCompletionSummary', () => {
  it('says planning is complete in its heading', () => {
    const summary = renderSummary()

    expect(summary.getByRole('heading', { name: 'Planning is complete' })).toBeInTheDocument()
  })

  it('draws a tick that assistive technology skips', () => {
    renderSummary()

    expect(document.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
  })

  it('shows the way of the plan to GitHub before the tickets', () => {
    const summary = renderSummary({
      planOnGitHub: <a href="/plan">Open a pull request with the plan</a>,
    })

    expect(summary.getAllByRole('link').map((link) => link.textContent)).toStrictEqual([
      'Open a pull request with the plan',
      'Go to the tickets',
    ])
  })

  it('links to the tickets of the epic on the board', () => {
    const summary = renderSummary()

    expect(summary.getByRole('link', { name: 'Go to the tickets' })).toHaveAttribute(
      'href',
      '/in-progress?epic=invoice-export',
    )
  })

  it.each([
    { finished: [0, 0], sentence: '0 of 6 tickets are finished.' },
    { finished: [1, 0], sentence: '1 of 6 tickets is finished.' },
    { finished: [4, 2], sentence: '6 of 6 tickets are finished.' },
  ])('says “$sentence” for the tickets of 2 milestones', ({ finished, sentence }) => {
    const summary = renderSummary({
      milestoneTickets: {
        availability: { status: 'available' },
        milestones: [milestoneWith(finished[0], 4), milestoneWith(finished[1], 2)],
      },
    })

    expect(summary.getByText(sentence)).toBeInTheDocument()
  })

  it.each<{
    readonly situation: string
    readonly milestoneTickets: EpicCompletionSummaryProps['milestoneTickets']
  }>([
    { situation: 'GitHub has not answered yet', milestoneTickets: undefined },
    {
      situation: 'Can’t connect to GitHub',
      milestoneTickets: {
        availability: { status: 'unavailable', reason: 'no network' },
        milestones: [milestoneWith(0, 6)],
      },
    },
    {
      situation: 'the epic has no tickets',
      milestoneTickets: { availability: { status: 'available' }, milestones: [] },
    },
  ])('counts no finished tickets when $situation', ({ milestoneTickets }) => {
    const summary = renderSummary({ milestoneTickets })

    expect(summary.queryByText(/finished/)).not.toBeInTheDocument()
  })

  it('offers no tickets on a shipped epic', () => {
    const summary = renderSummary({ shipped: true })

    expect(summary.queryByRole('link', { name: 'Go to the tickets' })).not.toBeInTheDocument()
  })

  it('draws the summary on a glass panel', () => {
    const summary = renderSummary()

    expect(
      summary.getByRole('heading', { name: 'Planning is complete' }).closest('.cad-glass-panel'),
    ).not.toBeNull()
  })

  it('shows no table', () => {
    renderSummary()

    expect(screen.queryByRole('table')).toBeNull()
  })

  it('calls onShip when the reader presses “Mark this epic as shipped”', async () => {
    const onShip = vi.fn()
    const summary = renderSummary({ onShip })

    await userEvent.click(summary.getByRole('button', { name: 'Mark this epic as shipped' }))

    expect(onShip).toHaveBeenCalledTimes(1)
  })

  it.each([
    { finished: 5, offers: 0 },
    { finished: 6, offers: 1 },
  ])('offers to ship an epic $offers times with $finished of 6 tickets finished', (example) => {
    const summary = renderSummary({
      milestoneTickets: {
        availability: { status: 'available' },
        milestones: [milestoneWith(example.finished, 6)],
      },
    })

    expect(summary.queryAllByRole('button', { name: 'Mark this epic as shipped' })).toHaveLength(
      example.offers,
    )
  })

  it('disables “Mark this epic as shipped” while a stage transition is running', () => {
    const summary = renderSummary({ busy: true })

    expect(summary.getByRole('button', { name: 'Mark this epic as shipped' })).toBeDisabled()
  })

  it('shows no “Mark this epic as shipped” button on a shipped epic', () => {
    const summary = renderSummary({ shipped: true })

    expect(
      summary.queryByRole('button', { name: 'Mark this epic as shipped' }),
    ).not.toBeInTheDocument()
  })

  it('offers nothing to edit', () => {
    const summary = renderSummary()

    expect([
      summary.queryByRole('textbox'),
      document.querySelector('[contenteditable]'),
      document.querySelector('.ProseMirror'),
    ]).toStrictEqual([null, null, null])
  })
})
