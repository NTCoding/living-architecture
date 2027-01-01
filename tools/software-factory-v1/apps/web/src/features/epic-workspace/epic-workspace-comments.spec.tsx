import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'
import { proseEditorHost, selectFirstParagraphRange } from './__fixtures__/prose-editor-selection'
import { requiredElement, revealThread } from './__fixtures__/workspace-dom-fixtures'

const PASSAGE_LENGTH = 24
const NEW_THREAD_BODY = 'Check CAD ruler ticks.'

/** Selects the first words of the document, and returns them as a comment quotes them. */
function selectPassage(): string {
  const words = requiredElement(proseEditorHost().querySelector('p'), 'the first paragraph')
  selectFirstParagraphRange(0, PASSAGE_LENGTH)
  return String(words.textContent).slice(0, PASSAGE_LENGTH).trim()
}

async function startThreadFromSelectedPassage(user: UserEvent): Promise<string> {
  const passage = selectPassage()
  await user.click(await screen.findByRole('button', { name: 'Comment' }))
  await user.type(screen.getByLabelText('Your comment'), NEW_THREAD_BODY)
  await user.click(screen.getByRole('button', { name: 'Post the comment' }))
  return passage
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

    await screen.findByTestId('thread-card-T-01')
    selectFirstParagraphRange(3, 4)

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Comment' })).not.toBeInTheDocument()
    })
  })

  it('shows no comment chip while no passage is selected', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByTestId('thread-card-T-01')
    expect(screen.queryByRole('button', { name: 'Comment' })).not.toBeInTheDocument()
  })

  it('opens a new thread that quotes the selected passage when the comment chip is pressed', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByTestId('thread-card-T-01')
    const passage = selectPassage()

    await user.click(await screen.findByRole('button', { name: 'Comment' }))

    expect(within(screen.getByTestId('new-thread-card')).getByText(passage)).toBeInTheDocument()
  })

  it('anchors a new thread to the passage the reader selected', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByTestId('thread-card-T-01')
    const passage = await startThreadFromSelectedPassage(user)

    const workspace = await client.getEpicWorkspace('software-factory-ux')
    const createdThread = workspace.threads.find((thread) =>
      thread.messages.some((message) => message.body === NEW_THREAD_BODY),
    )
    expect(createdThread?.anchor.quote).toBe(passage)
    expect(createdThread?.anchor.headingPath).toBe('1. Overview')
  })

  it('marks no passage as active until the reader clicks one', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByTestId('thread-card-T-01')
    expect(highlightedPassage()).not.toHaveClass('cad-inline-thread-highlight-active')
  })

  it('marks a highlighted passage as active when the reader clicks it', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByTestId('thread-card-T-01')

    fireEvent.click(highlightedPassage())

    await waitFor(() => {
      expect(highlightedPassage()).toHaveClass('cad-inline-thread-highlight-active')
    })
  })

  it('opens the thread of a highlighted passage when the reader clicks it', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByTestId('thread-card-T-01')

    fireEvent.click(highlightedPassage())

    expect(await screen.findByLabelText('Your reply')).toBeInTheDocument()
  })

  it('adds the posted comment to the comments beside the document', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)
    await screen.findByTestId('thread-card-T-01')

    await startThreadFromSelectedPassage(user)

    await waitFor(() => {
      expect(screen.queryByTestId('new-thread-card')).not.toBeInTheDocument()
    })
    const comment = screen.getByText(NEW_THREAD_BODY)
    expect(comment.closest('[data-testid^="thread-card-"]')).not.toBeNull()
    expect(screen.getAllByTestId(/^thread-card-/)).toHaveLength(3)
  })

  it('shows a sent reply in the thread it was written in', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    await screen.findByTestId('thread-card-T-01')
    await revealThread(user, 'T-01')
    await user.type(screen.getByLabelText('Your reply'), 'Confirmed ruler interval.')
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
      screen.queryByRole('complementary', { name: 'Comments on the document' }),
      screen.queryByRole('button', { name: /comment/iu }),
    ]).toStrictEqual([null, null])
  })

  it('leaves no room for comments once planning is complete', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/role-check-incremental-cache']} />)

    await screen.findByRole('heading', { name: 'Planning is complete' })
    const row = requiredElement(document.querySelector('[data-workspace-row]'), 'the workspace row')
    expect(row.children).toHaveLength(2)
  })

  it('shows the comments panel beside a document', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/software-factory-ux?doc=prd']} />)

    expect(
      await screen.findByRole('complementary', { name: 'Comments on the document' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Hide the comments')).toBeInTheDocument()
  })
})
