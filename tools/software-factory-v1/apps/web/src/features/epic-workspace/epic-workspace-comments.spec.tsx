import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'
import { proseEditorHost, selectFirstParagraphRange } from './__fixtures__/prose-editor-selection'
import { requiredElement } from './__fixtures__/workspace-dom-fixtures'

const SELECTED_PASSAGE = 'A maintainer plans an epic'
const NEW_THREAD_BODY = 'Check CAD ruler ticks.'

async function startThreadFromSelectedPassage(user: UserEvent): Promise<void> {
  selectFirstParagraphRange(0, SELECTED_PASSAGE.length)
  await user.click(await screen.findByRole('button', { name: 'Comment' }))
  await user.type(screen.getByLabelText('New comment body'), NEW_THREAD_BODY)
  await user.click(screen.getByRole('button', { name: 'Post the comment' }))
}

function highlightedPassage(): Element {
  return requiredElement(
    proseEditorHost().querySelector('[data-thread-ids]'),
    'a highlighted passage in the document',
  )
}

describe('FactoryApp epic workspace comments', () => {
  it('shows no comment chip for a selection that holds no words', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    selectFirstParagraphRange(3, 4)

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Comment' })).not.toBeInTheDocument()
    })
  })

  it('shows no comment chip while no passage is selected', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    expect(screen.queryByRole('button', { name: 'Comment' })).not.toBeInTheDocument()
  })

  it('shows the comment chip while a passage is selected', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByText(/T-01/)

    selectFirstParagraphRange(0, SELECTED_PASSAGE.length)

    expect(await screen.findByRole('button', { name: 'Comment' })).toBeInTheDocument()
  })

  it('takes the comment chip away when the reader clicks beside the document', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByText(/T-01/)
    selectFirstParagraphRange(0, SELECTED_PASSAGE.length)
    await screen.findByRole('button', { name: 'Comment' })

    await user.click(document.body)

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Comment' })).not.toBeInTheDocument()
    })
  })

  it('takes the comment chip away when the reader presses Escape', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByText(/T-01/)
    selectFirstParagraphRange(0, SELECTED_PASSAGE.length)
    await screen.findByRole('button', { name: 'Comment' })

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('button', { name: 'Comment' })).not.toBeInTheDocument()
  })

  it('keeps the comment chip while the reader moves to it with the keyboard', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByText(/T-01/)
    selectFirstParagraphRange(0, SELECTED_PASSAGE.length)
    const chip = await screen.findByRole('button', { name: 'Comment' })

    act(() => {
      chip.focus()
    })

    expect(chip).toBeInTheDocument()
    expect(chip).toHaveFocus()
  })

  it('takes the comment chip away when the reader leaves it with the keyboard', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByText(/T-01/)
    selectFirstParagraphRange(0, SELECTED_PASSAGE.length)
    const chip = await screen.findByRole('button', { name: 'Comment' })
    act(() => {
      chip.focus()
    })

    act(() => {
      chip.blur()
    })

    expect(chip).not.toBeInTheDocument()
  })

  it('opens a new thread that quotes the selected passage when the comment chip is pressed', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByText(/T-01/)
    selectFirstParagraphRange(0, SELECTED_PASSAGE.length)

    await user.click(await screen.findByRole('button', { name: 'Comment' }))

    expect(screen.getByText('NEW THREAD · § 1. Problem summary')).toBeInTheDocument()
    expect(screen.getByText(`“${SELECTED_PASSAGE}”`)).toBeInTheDocument()
  })

  it('anchors a new thread to the passage the reader selected', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    await startThreadFromSelectedPassage(user)

    const workspace = await client.getEpicWorkspace('software-factory-ux')
    const createdThread = workspace.threads.find((thread) =>
      thread.messages.some((message) => message.body === NEW_THREAD_BODY),
    )
    expect(createdThread?.anchor.quote).toBe(SELECTED_PASSAGE)
    expect(createdThread?.anchor.headingPath).toBe('1. Problem summary')
  })

  it('marks no passage as active until the reader clicks one', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    expect(highlightedPassage()).not.toHaveClass('cad-inline-thread-highlight-active')
  })

  it('marks a highlighted passage as active when the reader clicks it', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByText(/T-01/)

    fireEvent.click(highlightedPassage())

    await waitFor(() => {
      expect(highlightedPassage()).toHaveClass('cad-inline-thread-highlight-active')
    })
  })

  it('opens the thread of a highlighted passage when the reader clicks it', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByText(/T-01/)

    fireEvent.click(highlightedPassage())

    expect(await screen.findByLabelText('Reply to T-01')).toBeInTheDocument()
  })

  it('adds the posted comment to the margin as a callout plate', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByText(/T-01/)

    await startThreadFromSelectedPassage(user)

    const comment = await screen.findByText(NEW_THREAD_BODY)
    expect(comment.closest('[data-testid^="thread-card-"]')).toHaveAttribute(
      'data-comment-surface',
      'callout-plate-thread',
    )
    expect(screen.getAllByTestId(/^thread-card-/)).toHaveLength(4)
  })

  it('shows a sent reply in the thread it was written in', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByText(/T-01/)
    await user.click(screen.getByRole('button', { name: 'Show thread T-01' }))
    await user.type(screen.getByLabelText('Reply to T-01'), 'Confirmed ruler interval.')
    await user.click(
      within(screen.getByTestId('thread-card-T-01')).getByRole('button', { name: 'Reply' }),
    )
    expect(await screen.findByText('Confirmed ruler interval.')).toBeInTheDocument()
  })

  it('shows no comments panel once planning is complete', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/role-check-incremental-cache']} />)

    await screen.findByRole('heading', { name: 'Planning is complete' })
    expect([
      screen.queryByRole('complementary', { name: 'Document margin threads' }),
      screen.queryByLabelText('Collapse threads panel'),
      screen.queryByRole('button', { name: 'Comments' }),
    ]).toStrictEqual([null, null, null])
  })

  it('leaves the margin column empty once planning is complete', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/role-check-incremental-cache']} />)

    await screen.findByRole('heading', { name: 'Planning is complete' })
    const marginColumn = requiredElement(
      document.querySelector('[data-workspace-row]'),
      'the workspace row',
    ).children[2]
    expect({
      tag: marginColumn?.tagName,
      text: marginColumn?.textContent,
      chrome: marginColumn?.querySelectorAll('aside, button, svg, header, hr').length,
    }).toStrictEqual({ tag: 'DIV', text: '', chrome: 0 })
  })

  it('shows the comments panel beside a document', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    expect(
      await screen.findByRole('complementary', { name: 'Document margin threads' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Collapse threads panel')).toBeInTheDocument()
  })
})
