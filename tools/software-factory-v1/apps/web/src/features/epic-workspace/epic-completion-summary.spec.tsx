import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EpicCompletionSummary } from './epic-completion-summary'

function renderSummary() {
  render(<EpicCompletionSummary />)
  return within(screen.getByRole('region', { name: 'Planning completion summary' }))
}

describe('EpicCompletionSummary', () => {
  it('says planning is complete in its heading', () => {
    const summary = renderSummary()

    expect(summary.getByRole('heading', { name: 'Planning is complete' })).toBeInTheDocument()
  })

  it('says nothing else is needed from the reader', () => {
    const summary = renderSummary()

    expect(summary.getByText('Nothing else is needed from you.')).toBeInTheDocument()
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

  it('offers nothing to edit', () => {
    const summary = renderSummary()

    expect([
      summary.queryByRole('textbox'),
      document.querySelector('[contenteditable]'),
      document.querySelector('.ProseMirror'),
    ]).toStrictEqual([null, null, null])
  })
})
