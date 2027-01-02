import { render, screen } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

class RefusedAnswersError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'RefusedAnswersError'
  }
}

const FIRST_QUESTION =
  'Which flow did you last fail to follow because it continued in another repository?'
const ANSWER = 'The order flow of the shop.'

async function answerEveryOpenQuestion(user: UserEvent): Promise<void> {
  await user.type(await screen.findByLabelText(FIRST_QUESTION), ANSWER)
  for (const question of [
    'What do you do today when a graph ends at the border of a repository?',
    'What went wrong because nobody saw the whole flow?',
  ]) {
    await user.type(screen.getByLabelText(question), ANSWER)
  }
  await user.click(screen.getByRole('button', { name: 'Send the answers' }))
}

describe('FactoryApp questionnaire answer refusal', () => {
  it('shows the sentence the factory wrote instead of dropping the answers quietly', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'sendPlanningStageAnswers').mockRejectedValueOnce(
      new RefusedAnswersError("Planning question 'q-who' was not found."),
    )

    render(<FactoryApp client={client} initialEntries={['/epics/cross-repo-graph-linking']} />)

    await answerEveryOpenQuestion(user)

    expect(await screen.findByText("Planning question 'q-who' was not found.")).toBeInTheDocument()
  })

  it('keeps the answers in the boxes the reader typed them in', async () => {
    const user = userEvent.setup()
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'sendPlanningStageAnswers').mockRejectedValueOnce(
      new RefusedAnswersError("Planning question 'q-who' was not found."),
    )

    render(<FactoryApp client={client} initialEntries={['/epics/cross-repo-graph-linking']} />)

    await answerEveryOpenQuestion(user)
    await screen.findByText("Planning question 'q-who' was not found.")

    expect(screen.getByLabelText(FIRST_QUESTION)).toHaveValue(ANSWER)
  })
})
