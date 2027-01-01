import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EpicCompletionSummary, type EpicCompletionSummaryProps } from './epic-completion-summary'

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

  it('says that every stage is approved', () => {
    const summary = renderSummary()

    expect(summary.getByText('Every stage is approved.')).toBeInTheDocument()
  })

  it('draws a tick that assistive technology skips', () => {
    renderSummary()

    expect(document.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
  })

  it('says a document can still be edited from the side rail', () => {
    const summary = renderSummary()

    expect(summary.getByText('Edit any document from the side rail.')).toBeInTheDocument()
  })

  it('links to the milestone tickets', () => {
    const summary = renderSummary()

    expect(
      summary.getByRole('link', { name: 'Look at the milestone tickets.' }),
    ).toBeInTheDocument()
  })

  it('offers the way of the plan to GitHub before the tickets to build', () => {
    const summary = renderSummary({ planOnGitHub: <a href="/plan">Put the plan on GitHub.</a> })

    expect(
      summary
        .getAllByRole('link')
        .slice(0, 2)
        .map((link) => link.textContent),
    ).toStrictEqual(['Put the plan on GitHub.', 'Build the tickets.'])
  })

  it('links to the tickets of the epic on the board', () => {
    const summary = renderSummary()

    expect(summary.getByRole('link', { name: 'Build the tickets.' })).toHaveAttribute(
      'href',
      '/in-progress?epic=invoice-export',
    )
  })

  it('offers no tickets to build on a shipped epic', () => {
    const summary = renderSummary({ shipped: true })

    expect(summary.queryByRole('link', { name: 'Build the tickets.' })).not.toBeInTheDocument()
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

  it('calls onShip when the reader presses “Mark as shipped”', async () => {
    const onShip = vi.fn()
    const summary = renderSummary({ onShip })

    await userEvent.click(summary.getByRole('button', { name: 'Mark as shipped' }))

    expect(onShip).toHaveBeenCalledTimes(1)
  })

  it('disables “Mark as shipped” while a stage transition is running', () => {
    const summary = renderSummary({ busy: true })

    expect(summary.getByRole('button', { name: 'Mark as shipped' })).toBeDisabled()
  })

  it('shows no “Mark as shipped” button on a shipped epic', () => {
    const summary = renderSummary({ shipped: true })

    expect(summary.queryByRole('button', { name: 'Mark as shipped' })).not.toBeInTheDocument()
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
