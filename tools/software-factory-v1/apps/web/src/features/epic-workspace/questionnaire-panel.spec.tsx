import type {
  PlanningDocumentSnapshot,
  PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { QuestionnairePanel } from './questionnaire-panel'
import { resolveQuestionnaireView } from './questionnaire-view'

const QUESTIONS: PlanningStageQuestions = {
  epicSlug: 'epic-a',
  stage: 'problem-definition',
  updatedAt: '2026-11-30T10:00:00.000Z',
  questions: [
    { id: 'q-who', question: 'Who has the problem?', why: 'It sets the scope.' },
    { id: 'q-why', question: 'Why does it matter?', answer: 'It costs a day.' },
  ],
}

describe('QuestionnairePanel', () => {
  it('counts the questions and shows which one is answered', () => {
    render(
      <QuestionnairePanel
        questions={QUESTIONS}
        busy={false}
        onAnswer={vi.fn()}
        onClear={vi.fn()}
      />,
    )

    expect(screen.getByText('2 questions · 1 answered · answer them in any order')).toBeVisible()
    expect(screen.getByText('ANSWERED')).toBeVisible()
    expect(screen.getByText('NOT ANSWERED')).toBeVisible()
    expect(screen.getByText('It sets the scope.')).toBeVisible()
  })

  it('answers a question through the box', async () => {
    const user = userEvent.setup()
    const onAnswer = vi.fn(async () => undefined)
    render(
      <QuestionnairePanel
        questions={QUESTIONS}
        busy={false}
        onAnswer={onAnswer}
        onClear={vi.fn()}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Answer' }))
    await user.type(screen.getByLabelText('Your answer'), 'A maintainer.')
    await user.click(screen.getByRole('button', { name: 'Save answer' }))

    await waitFor(() => {
      expect(onAnswer).toHaveBeenCalledWith('q-who', 'A maintainer.')
    })
  })

  it('edits an answer that already exists', async () => {
    const user = userEvent.setup()
    const onAnswer = vi.fn(async () => undefined)
    render(
      <QuestionnairePanel
        questions={QUESTIONS}
        busy={false}
        onAnswer={onAnswer}
        onClear={vi.fn()}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Edit answer' }))
    expect(screen.getByLabelText('Your answer')).toHaveValue('It costs a day.')
    await user.type(screen.getByLabelText('Your answer'), ' More.')
    await user.click(screen.getByRole('button', { name: 'Save answer' }))

    await waitFor(() => {
      expect(onAnswer).toHaveBeenCalledWith('q-why', 'It costs a day. More.')
    })
  })

  it('clears an answer', async () => {
    const user = userEvent.setup()
    const onClear = vi.fn(async () => undefined)
    render(
      <QuestionnairePanel
        questions={QUESTIONS}
        busy={false}
        onAnswer={vi.fn()}
        onClear={onClear}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Clear' }))

    await waitFor(() => {
      expect(onClear).toHaveBeenCalledWith('q-why')
    })
  })

  it('cancels an edit without saving it', async () => {
    const user = userEvent.setup()
    const onAnswer = vi.fn(async () => undefined)
    render(
      <QuestionnairePanel
        questions={QUESTIONS}
        busy={false}
        onAnswer={onAnswer}
        onClear={vi.fn()}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Answer' }))
    await user.type(screen.getByLabelText('Your answer'), 'Not saved.')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByLabelText('Your answer')).not.toBeInTheDocument()
    expect(onAnswer).not.toHaveBeenCalled()
  })

  it('refuses to save an empty answer', async () => {
    const user = userEvent.setup()
    const onAnswer = vi.fn(async () => undefined)
    render(
      <QuestionnairePanel
        questions={QUESTIONS}
        busy={false}
        onAnswer={onAnswer}
        onClear={vi.fn()}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Answer' }))
    await user.type(screen.getByLabelText('Your answer'), '   ')
    await user.click(screen.getByRole('button', { name: 'Save answer' }))

    expect(onAnswer).not.toHaveBeenCalled()
  })

  it('says the agent is writing once every question has an answer', async () => {
    const user = userEvent.setup()
    render(
      <QuestionnairePanel
        questions={{
          ...QUESTIONS,
          questions: [
            { id: 'q-who', question: 'Who has the problem?', answer: 'A maintainer.' },
            { id: 'q-why', question: 'Why does it matter?', answer: 'It costs a day.' },
          ],
        }}
        busy={false}
        onAnswer={vi.fn()}
        onClear={vi.fn()}
      />,
    )

    expect(
      screen.getByText('2 questions answered · the agent is writing the first version'),
    ).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Edit answer to: Who has the problem?' }))
    expect(screen.getByLabelText('Your answer')).toHaveValue('A maintainer.')
  })
})

describe('resolveQuestionnaireView', () => {
  const ROW = {
    stage: 'problem-definition',
    ordinal: 1,
    label: 'Problem definition',
    agentWork: '',
    humanGate: 'conversation-and-approval',
    documentType: 'problem-definition',
    returnsTo: [],
    state: 'current',
    waiting: { status: 'answers', documentType: 'problem-definition' },
  } as const

  const DOCUMENT: PlanningDocumentSnapshot = {
    epicSlug: 'epic-a',
    docType: 'problem-definition',
    title: 'Problem Definition',
    markdown: '# Problem Definition\n',
    revision: 'a'.repeat(64),
    status: 'in-review',
    updatedAt: '2026-11-30T10:00:00.000Z',
  }

  it('shows the questionnaire of the stage the reader is on while a question is unanswered', () => {
    expect(
      resolveQuestionnaireView({
        questions: [QUESTIONS],
        epicStage: 'problem-definition',
        selectedRailRow: ROW,
        activeDocument: undefined,
      }),
    ).toBe(QUESTIONS)
  })

  it('keeps asking while a question is unanswered even when the document is open', () => {
    expect(
      resolveQuestionnaireView({
        questions: [QUESTIONS],
        epicStage: 'problem-definition',
        selectedRailRow: ROW,
        activeDocument: DOCUMENT,
      }),
    ).toBe(QUESTIONS)
  })

  it('hides the questionnaire once the document exists and every question is answered', () => {
    expect(
      resolveQuestionnaireView({
        questions: [
          {
            ...QUESTIONS,
            questions: [{ id: 'q-who', question: 'Who has the problem?', answer: 'A maintainer.' }],
          },
        ],
        epicStage: 'problem-definition',
        selectedRailRow: ROW,
        activeDocument: DOCUMENT,
      }),
    ).toBeUndefined()
  })

  it('hides the questionnaire when no stage row is selected', () => {
    expect(
      resolveQuestionnaireView({
        questions: [QUESTIONS],
        epicStage: 'problem-definition',
        selectedRailRow: undefined,
        activeDocument: undefined,
      }),
    ).toBeUndefined()
  })

  it('hides the questionnaire when the reader is on another stage', () => {
    expect(
      resolveQuestionnaireView({
        questions: [QUESTIONS],
        epicStage: 'problem-definition',
        selectedRailRow: { ...ROW, stage: 'prd-drafting' },
        activeDocument: undefined,
      }),
    ).toBeUndefined()
  })

  it('hides the questionnaire when the stage has none', () => {
    expect(
      resolveQuestionnaireView({
        questions: [],
        epicStage: 'problem-definition',
        selectedRailRow: ROW,
        activeDocument: undefined,
      }),
    ).toBeUndefined()
  })
})
