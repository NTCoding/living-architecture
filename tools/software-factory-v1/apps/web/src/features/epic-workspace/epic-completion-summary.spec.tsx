import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EpicCompletionSummary } from './epic-completion-summary'

function renderSummary() {
  render(<EpicCompletionSummary />)
  return within(screen.getByRole('region', { name: 'Planning completion summary' }))
}

describe('EpicCompletionSummary', () => {
  it('confirms the planning with a mark, a headline and one line saying nothing more is needed', () => {
    const summary = renderSummary()

    expect(summary.getByRole('heading', { name: 'Planning is complete' })).toBeInTheDocument()
    expect(summary.getByText('Nothing else is needed from you.')).toBeInTheDocument()
    expect(document.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
  })

  it('lists the options that are actually available', () => {
    const summary = renderSummary()

    expect([
      summary.getByText('Edit any document from the side rail.'),
      summary.getByRole('link', { name: 'Look at the milestone tickets.' }),
    ]).toStrictEqual([expect.anything(), expect.anything()])
  })

  it('sits inside a glass surface like the panels around it', () => {
    const summary = renderSummary()

    expect(
      summary.getByRole('heading', { name: 'Planning is complete' }).closest('.cad-glass-panel'),
    ).not.toBeNull()
  })

  it('renders no table on the last step', () => {
    renderSummary()

    expect(screen.queryByRole('table')).toBeNull()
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
