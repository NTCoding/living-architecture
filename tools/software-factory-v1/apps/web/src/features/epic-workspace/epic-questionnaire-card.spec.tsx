import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

function createMemoryStorage(): KeyValueStorage {
  const entries = new Map<string, string>()
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value)
    },
    removeItem: (key) => {
      entries.delete(key)
    },
  }
}

class MissingQuestionnaireCardError extends Error {
  constructor() {
    super('Expected the questionnaire to sit in the Option 3 Deep Navy Crown sheet.')
    this.name = 'MissingQuestionnaireCardError'
  }
}

function requireQuestionnaireCard(heading: HTMLElement | null): HTMLElement {
  const card = heading?.closest('.cad-read-crown-sheet')
  if (!(card instanceof HTMLElement)) {
    throw new MissingQuestionnaireCardError()
  }
  return card
}

describe('questionnaire card', () => {
  it('draws the questionnaire on the Option 3 Deep Navy Crown sheet with the send button inside it', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/cross-repo-graph-linking']} />)

    const heading = await screen.findByRole('heading', { name: 'Problem definition' })
    const card = requireQuestionnaireCard(heading)

    expect(card).toContainElement(screen.getByRole('button', { name: 'Send the answers' }))
    expect(within(card).getAllByRole('textbox')).toHaveLength(3)
  })

  it('opens the problem definition on the card’s questions with a clean count line and no first-attempt block', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/cross-repo-graph-linking']} />)

    const card = requireQuestionnaireCard(
      await screen.findByRole('heading', { name: 'Problem definition' }),
    )
    const countLine = within(card).getByText(/^\d+ questions · \d+ answered$/u)

    expect(countLine.tagName).toBe('P')
    expect(within(card).queryByText('The agent’s first attempt')).not.toBeInTheDocument()
  })

  it('hands the answered round to the agent from the card, and the stage moves on in one voice', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/epics/cross-repo-graph-linking']} />)

    const card = requireQuestionnaireCard(
      await screen.findByRole('heading', { name: 'Problem definition' }),
    )
    for (const box of within(card).getAllByRole('textbox')) {
      await user.type(box, 'An answer written in the card.')
    }
    await user.click(screen.getByRole('button', { name: 'Send the answers' }))

    expect(
      await screen.findByText('STAGE 1 OF 8 · PROBLEM DEFINITION · DRAFTING'),
    ).toBeInTheDocument()
    expect(screen.getByText('DRAFTING')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Send the answers' })).not.toBeInTheDocument()
  })
})
