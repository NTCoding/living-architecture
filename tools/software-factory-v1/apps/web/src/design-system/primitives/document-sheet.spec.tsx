import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DocumentSheet } from './index'

describe('DocumentSheet', () => {
  it('shows the title of the document above its text', () => {
    render(<DocumentSheet title="PRD">The text</DocumentSheet>)

    expect(screen.getByRole('heading', { name: 'PRD' })).toBeVisible()
    expect(screen.getByText('The text')).toBeVisible()
  })

  it('puts the state, the note and the actions in its head', () => {
    render(
      <DocumentSheet
        title="PRD"
        status={<span>Saved</span>}
        note="Two questions for you."
        actions={<button type="button">Contents</button>}
      >
        The text
      </DocumentSheet>,
    )

    expect(screen.getByRole('banner')).toHaveTextContent('PRDSavedTwo questions for you.Contents')
  })
})
