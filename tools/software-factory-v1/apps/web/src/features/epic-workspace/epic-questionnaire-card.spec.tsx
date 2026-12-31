import { render, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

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

async function openQuestionnaireCard(): Promise<HTMLElement> {
  const client = new LocalFactoryClient({ storage: createMemoryStorage() })
  render(<FactoryApp client={client} initialEntries={['/epics/cross-repo-graph-linking']} />)
  return requireQuestionnaireCard(
    await screen.findByRole('heading', { name: 'Problem definition' }),
  )
}

async function sendEveryAnswer(user: UserEvent, card: HTMLElement): Promise<void> {
  for (const box of within(card).getAllByRole('textbox')) {
    await user.type(box, 'An answer written in the card.')
  }
  await user.click(within(card).getByRole('button', { name: 'Send the answers' }))
}

describe('FactoryApp stage questionnaire card', () => {
  it('offers Send the answers inside the Deep Navy Crown sheet', async () => {
    const card = await openQuestionnaireCard()

    expect(card).toContainElement(screen.getByRole('button', { name: 'Send the answers' }))
  })

  it('offers an answer box for each of the three questions of the stage', async () => {
    const card = await openQuestionnaireCard()

    expect(within(card).getAllByRole('textbox')).toHaveLength(3)
  })

  it('counts the questions in a paragraph rather than a heading', async () => {
    const card = await openQuestionnaireCard()

    expect(within(card).getByText(/^\d+ questions · \d+ answered$/u).tagName).toBe('P')
  })

  it('does not show the first attempt of the agent', async () => {
    const card = await openQuestionnaireCard()

    expect(within(card).queryByText('The agent’s first attempt')).not.toBeInTheDocument()
  })

  it('moves the stage to DRAFTING once the reader sent every answer', async () => {
    const user = userEvent.setup()
    const card = await openQuestionnaireCard()

    await sendEveryAnswer(user, card)

    expect(
      await screen.findByText('STAGE 1 OF 8 · PROBLEM DEFINITION · DRAFTING'),
    ).toBeInTheDocument()
    expect(screen.getByText('DRAFTING')).toBeInTheDocument()
  })

  it('offers no Send the answers button once the reader sent every answer', async () => {
    const user = userEvent.setup()
    const card = await openQuestionnaireCard()

    await sendEveryAnswer(user, card)

    await screen.findByText('STAGE 1 OF 8 · PROBLEM DEFINITION · DRAFTING')
    expect(screen.queryByRole('button', { name: 'Send the answers' })).not.toBeInTheDocument()
  })
})
