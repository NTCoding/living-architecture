import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import {
  CURRENT_ROUND,
  FOLLOW_UP_ROUND,
  HALF_ANSWERED_ROUND,
  OPENING_ROUND_WITH_WRAPPING_QUESTIONS,
  ROUND_OF_SHORT_QUESTIONS,
  WRAPPING_QUESTIONS,
} from './__fixtures__/questionnaire-rounds'
import { QuestionnairePanel } from './questionnaire-panel'
import type { QuestionnaireView } from './questionnaire-view'

function renderPanel(questionnaire: QuestionnaireView, busy = false) {
  const onSendAnswers = vi.fn(async () => undefined)
  const view = render(
    <QuestionnairePanel questionnaire={questionnaire} busy={busy} onSendAnswers={onSendAnswers} />,
  )
  return { container: view.container, onSendAnswers }
}

describe('QuestionnairePanel', () => {
  it('puts the first question straight under the header', () => {
    renderPanel(ROUND_OF_SHORT_QUESTIONS)

    const header = screen.getByRole('heading', { name: 'Solution exploration' }).closest('header')

    expect(header?.nextElementSibling?.querySelector('section')).toContainElement(
      screen.getByRole('heading', { name: '1. Which of these three is closest?' }),
    )
  })

  it('shows a question longer than one line in full', () => {
    renderPanel(OPENING_ROUND_WITH_WRAPPING_QUESTIONS)

    for (const [index, question] of WRAPPING_QUESTIONS.entries()) {
      const label = screen.getByText(`${String(index + 1)}. ${question}`)
      expect(label).toBeVisible()
      expect(label).not.toHaveClass('truncate')
    }
  })

  it('gives a question longer than one line an answer box of four lines', () => {
    renderPanel(OPENING_ROUND_WITH_WRAPPING_QUESTIONS)

    for (const question of WRAPPING_QUESTIONS) {
      expect(screen.getByRole('textbox', { name: question })).toHaveAttribute('rows', '4')
    }
  })

  it('names the stage in its heading', () => {
    renderPanel(CURRENT_ROUND)

    expect(screen.getByRole('heading', { name: 'Problem definition' })).toBeVisible()
  })

  it('counts no answers before the reader types one', () => {
    renderPanel(CURRENT_ROUND)

    expect(screen.getByText('0 of 2 answered')).toBeVisible()
  })

  it('offers an answer box for every question of the round', () => {
    renderPanel(CURRENT_ROUND)

    expect(screen.getByRole('textbox', { name: 'Who has the problem?' })).toBeVisible()
    expect(screen.getByRole('textbox', { name: 'Why does it matter?' })).toBeVisible()
  })

  it('shows a single open question without a number and without a count', () => {
    renderPanel(HALF_ANSWERED_ROUND)

    expect(screen.getByRole('heading', { name: 'Why does it matter?' })).toBeVisible()
    expect(screen.queryByText(/answered/)).not.toBeInTheDocument()
  })

  it('offers an answer box only for a question that is still unanswered', () => {
    renderPanel(HALF_ANSWERED_ROUND)

    expect(screen.getByRole('textbox', { name: 'Why does it matter?' })).toBeVisible()
    expect(screen.queryByRole('textbox', { name: 'Who has the problem?' })).not.toBeInTheDocument()
  })

  it('explains under the title why the agent asks again', () => {
    renderPanel(FOLLOW_UP_ROUND)

    expect(screen.getByText('Your answers led to 2 more questions.')).toBeVisible()
  })

  it('offers an answer box for every follow-up question', () => {
    renderPanel(FOLLOW_UP_ROUND)

    expect(
      screen.getByRole('textbox', { name: 'You wrote “A maintainer”. Who signs off?' }),
    ).toBeVisible()
    expect(
      screen.getByRole('textbox', {
        name: 'You said “Nobody can see it”. What is the worst case?',
      }),
    ).toBeVisible()
  })

  it('does not show the word “round” in a follow-up round', () => {
    const { container } = renderPanel(FOLLOW_UP_ROUND)

    expect(container.textContent).not.toMatch(/round/iu)
  })

  it('offers no button to the answers already sent in a follow-up round', () => {
    renderPanel(FOLLOW_UP_ROUND)

    expect(screen.queryByRole('button', { name: /sent/u })).not.toBeInTheDocument()
  })

  it('counts a question as answered as soon as its box has text', async () => {
    const user = userEvent.setup()
    renderPanel(CURRENT_ROUND)

    await user.type(screen.getByRole('textbox', { name: 'Who has the problem?' }), 'A maintainer.')

    expect(screen.getByText('1 of 2 answered')).toBeVisible()
  })

  it('starts an answer box at four lines', () => {
    renderPanel(CURRENT_ROUND)

    expect(screen.getByRole('textbox', { name: 'Who has the problem?' })).toHaveAttribute(
      'rows',
      '4',
    )
  })

  it('grows an answer box to eight lines for an answer of 400 characters', async () => {
    const user = userEvent.setup()
    renderPanel(CURRENT_ROUND)
    const box = screen.getByRole('textbox', { name: 'Who has the problem?' })

    await user.click(box)
    await user.paste('A'.repeat(400))

    expect(box).toHaveAttribute('rows', '8')
  })

  it('keeps Send the answers disabled while any box of the round is empty', async () => {
    const user = userEvent.setup()
    renderPanel(CURRENT_ROUND)
    const send = screen.getByRole('button', { name: 'Send the answers' })
    expect(send).toBeDisabled()

    await user.type(screen.getByRole('textbox', { name: 'Who has the problem?' }), 'A maintainer.')

    expect(send).toBeDisabled()
  })

  it('sends every answer of the round in one press', async () => {
    const user = userEvent.setup()
    const { onSendAnswers } = renderPanel(CURRENT_ROUND)

    await user.type(screen.getByRole('textbox', { name: 'Who has the problem?' }), 'A maintainer.')
    await user.type(screen.getByRole('textbox', { name: 'Why does it matter?' }), 'It costs a day.')
    await user.click(screen.getByRole('button', { name: 'Send the answers' }))

    await waitFor(() => {
      expect(onSendAnswers).toHaveBeenCalledWith([
        { questionId: 'q-who', answer: 'A maintainer.' },
        { questionId: 'q-why', answer: 'It costs a day.' },
      ])
    })
  })

  it('sends only the questions still open in a round that was partly answered', async () => {
    const user = userEvent.setup()
    const { onSendAnswers } = renderPanel(HALF_ANSWERED_ROUND)

    await user.type(screen.getByRole('textbox', { name: 'Why does it matter?' }), 'It costs a day.')
    await user.click(screen.getByRole('button', { name: 'Send the answer' }))

    await waitFor(() => {
      expect(onSendAnswers).toHaveBeenCalledWith([
        { questionId: 'q-why', answer: 'It costs a day.' },
      ])
    })
  })

  it('disables Send the answers while the panel is busy', () => {
    renderPanel(CURRENT_ROUND, true)

    expect(screen.getByRole('button', { name: 'Send the answers' })).toBeDisabled()
  })

  it('disables the answer boxes while the panel is busy', () => {
    renderPanel(CURRENT_ROUND, true)

    expect(screen.getByRole('textbox', { name: 'Who has the problem?' })).toBeDisabled()
  })
})
