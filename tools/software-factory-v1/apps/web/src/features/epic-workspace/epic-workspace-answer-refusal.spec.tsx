import type { KeyValueStorage } from '@software-factory/planning-use-cases'
import { render, screen } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { FactoryApp } from '../../shell/app'

class RefusedAnswersError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'RefusedAnswersError'
  }
}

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

const ANSWER = 'Nothing says which epic is waiting.'

async function answerEveryOpenQuestion(user: UserEvent): Promise<void> {
  for (const question of [
    'What is the problem?',
    'Where and when does it happen?',
    'Why does it matter?',
  ]) {
    await user.type(await screen.findByLabelText(question), ANSWER)
  }
  await user.click(screen.getByRole('button', { name: 'Send the answers' }))
}

describe('the questionnaire the agent replaced under the reader', () => {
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

    expect(screen.getByLabelText('What is the problem?')).toHaveValue(ANSWER)
  })
})
