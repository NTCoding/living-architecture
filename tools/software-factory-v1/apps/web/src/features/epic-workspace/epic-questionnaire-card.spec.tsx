import { render, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

class MissingQuestionnaireCardError extends Error {
  constructor() {
    super('Expected the questionnaire to be in a document sheet.')
    this.name = 'MissingQuestionnaireCardError'
  }
}

function requireQuestionnaireCard(heading: HTMLElement | null): HTMLElement {
  const card = heading?.closest('.cad-sheet')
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
  it('offers Send the answers inside the sheet of the stage', async () => {
    const card = await openQuestionnaireCard()

    expect(card).toContainElement(screen.getByRole('button', { name: 'Send the answers' }))
  })

  it('offers an answer box for each of the three questions of the stage', async () => {
    const card = await openQuestionnaireCard()

    expect(within(card).getAllByRole('textbox')).toHaveLength(3)
  })

  it('counts the answers that the person has written', async () => {
    const card = await openQuestionnaireCard()

    expect(within(card).getByText('0 of 3 answered')).toBeInTheDocument()
  })

  it('asks for a review once the person sent every answer', async () => {
    const user = userEvent.setup()
    const card = await openQuestionnaireCard()

    await sendEveryAnswer(user, card)

    expect(await screen.findByRole('button', { name: 'Approve' })).toBeInTheDocument()
    expect(screen.getAllByText('Ready for your review')).not.toHaveLength(0)
  })

  it('offers no Send the answers button once the person sent every answer', async () => {
    const user = userEvent.setup()
    const card = await openQuestionnaireCard()

    await sendEveryAnswer(user, card)

    await screen.findByRole('button', { name: 'Approve' })
    expect(screen.queryByRole('button', { name: 'Send the answers' })).not.toBeInTheDocument()
  })
})
