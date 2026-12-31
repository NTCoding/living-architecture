import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import {
  CURRENT_ROUND,
  FIRST_ATTEMPT_LINES,
  FIRST_ATTEMPT_TITLE,
  FOLLOW_UP_ROUND,
  HALF_ANSWERED_ROUND,
  OPENING_ROUND_WITH_WRAPPING_QUESTIONS,
  ROUND_CARRYING_A_FIRST_ATTEMPT,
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
  it('does not show the first attempt the agent made', () => {
    renderPanel(ROUND_CARRYING_A_FIRST_ATTEMPT)

    expect(screen.getByText('2 questions · 0 answered')).toBeVisible()
    expect(
      ['The agent’s first attempt', FIRST_ATTEMPT_TITLE, ...FIRST_ATTEMPT_LINES].filter(
        (copy) => screen.queryByText(copy) !== null,
      ),
    ).toStrictEqual([])
  })

  it('puts the first question straight under the header', () => {
    renderPanel(ROUND_CARRYING_A_FIRST_ATTEMPT)

    const header = screen.getByText('2 questions · 0 answered').closest('header')

    expect(header?.nextElementSibling?.querySelector('section')).toContainElement(
      screen.getByRole('heading', { name: 'Which of these three is closest?' }),
    )
  })

  it('shows a question longer than one line in full', () => {
    renderPanel(OPENING_ROUND_WITH_WRAPPING_QUESTIONS)

    for (const question of WRAPPING_QUESTIONS) {
      const label = screen.getByText(question)
      expect(label).toBeVisible()
      expect(label.textContent).toBe(question)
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

    expect(screen.getByText('2 questions · 0 answered')).toBeVisible()
  })

  it('offers an answer box for every question of the round', () => {
    renderPanel(CURRENT_ROUND)

    expect(screen.getByRole('textbox', { name: 'Who has the problem?' })).toBeVisible()
    expect(screen.getByRole('textbox', { name: 'Why does it matter?' })).toBeVisible()
  })

  it('separates the questions with the space-y-7 gap', () => {
    const { container } = renderPanel(CURRENT_ROUND)

    expect(container.querySelectorAll('.space-y-7 > section')).toHaveLength(2)
  })

  it('sets an answer box mt-2 below its question', () => {
    renderPanel(CURRENT_ROUND)

    expect(screen.getByRole('textbox', { name: 'Who has the problem?' }).parentElement).toHaveClass(
      'cad-read-crown-answer',
      'mt-2',
    )
  })

  it('counts an answer that was already sent', () => {
    renderPanel(HALF_ANSWERED_ROUND)

    expect(screen.getByText('2 questions · 1 answered')).toBeVisible()
  })

  it('offers an answer box only for a question that is still unanswered', () => {
    renderPanel(HALF_ANSWERED_ROUND)

    expect(screen.getByRole('textbox', { name: 'Why does it matter?' })).toBeVisible()
    expect(screen.queryByRole('textbox', { name: 'Who has the problem?' })).not.toBeInTheDocument()
  })

  it('heads a follow-up round with “Two more answers and I can write the draft.”', () => {
    renderPanel(FOLLOW_UP_ROUND)

    expect(screen.getByText('Two more answers and I can write the draft.')).toBeVisible()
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

  it('counts a box as answered as soon as it holds text', async () => {
    const user = userEvent.setup()
    renderPanel(CURRENT_ROUND)

    await user.type(screen.getByRole('textbox', { name: 'Who has the problem?' }), 'A maintainer.')

    expect(screen.getByText('2 questions · 1 answered')).toBeVisible()
  })

  it('starts an answer box at four lines', () => {
    renderPanel(CURRENT_ROUND)

    const box = screen.getByRole('textbox', { name: 'Who has the problem?' })
    expect(box).toHaveAttribute('rows', '4')
    expect(box).toHaveClass('min-h-[104px]')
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
    await user.click(screen.getByRole('button', { name: 'Send the answers' }))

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

  it('offers no answer box once every round is sent', () => {
    renderPanel({ ...FOLLOW_UP_ROUND, currentRound: undefined })

    expect(screen.queryAllByRole('textbox')).toHaveLength(0)
  })

  it('offers no Send the answers button once every round is sent', () => {
    renderPanel({ ...FOLLOW_UP_ROUND, currentRound: undefined })

    expect(screen.queryByRole('button', { name: 'Send the answers' })).not.toBeInTheDocument()
  })

  it('asks for no more answers once every round is sent', () => {
    const { container } = renderPanel({ ...FOLLOW_UP_ROUND, currentRound: undefined })

    expect(screen.getByRole('heading', { name: 'Problem definition' })).toBeVisible()
    expect(container.textContent).not.toMatch(/round|more answers/iu)
  })
})
