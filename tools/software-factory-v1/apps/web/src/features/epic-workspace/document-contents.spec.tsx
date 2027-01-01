import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DocumentContents } from './document-contents'
import type { DocumentHeading } from './document-outline'

const HEADINGS: readonly DocumentHeading[] = [
  { level: 2, title: 'Scope' },
  { level: 3, title: 'Goals' },
  { level: 2, title: 'Risks' },
]

function renderContents(headings: readonly DocumentHeading[] = HEADINGS): ReturnType<typeof vi.fn> {
  const onRevealHeading = vi.fn()
  render(
    <DocumentContents headings={headings} onRevealHeading={onRevealHeading}>
      <p>The control beside the contents</p>
    </DocumentContents>,
  )
  return onRevealHeading
}

async function openContents(): Promise<HTMLElement> {
  await userEvent.click(screen.getByRole('button', { name: 'Contents' }))
  return screen.getByRole('navigation', { name: 'Contents of the document' })
}

describe('DocumentContents', () => {
  it('lists the headings once the person opens the contents', async () => {
    renderContents()

    const contents = within(await openContents())

    expect(contents.getAllByRole('button').map((entry) => entry.textContent)).toStrictEqual([
      'Scope',
      'Goals',
      'Risks',
    ])
  })

  it('indents a heading below the heading that it belongs to', async () => {
    renderContents()

    const contents = within(await openContents())

    expect(contents.getByRole('button', { name: 'Scope' })).toHaveStyle({ paddingLeft: '0px' })
    expect(contents.getByRole('button', { name: 'Goals' })).toHaveStyle({ paddingLeft: '16px' })
  })

  it('reveals the heading that the person picks and closes the contents', async () => {
    const onRevealHeading = renderContents()
    const contents = await openContents()

    await userEvent.click(within(contents).getByRole('button', { name: 'Risks' }))

    expect(onRevealHeading).toHaveBeenCalledWith(2)
    expect(contents).not.toBeInTheDocument()
  })

  it('shows only the control beside it for a document with 2 headings', () => {
    renderContents(HEADINGS.slice(0, 2))

    expect(screen.queryByRole('button', { name: 'Contents' })).not.toBeInTheDocument()
    expect(screen.getByText('The control beside the contents')).toBeInTheDocument()
  })
})
