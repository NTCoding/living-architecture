import type {
  PlanningDocumentSnapshot,
  PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { QuestionnairePanel } from './questionnaire-panel'
import { resolveQuestionnaireView, type QuestionnaireView } from './questionnaire-view'

const QUESTIONS: PlanningStageQuestions = {
  epicSlug: 'epic-a',
  stage: 'problem-definition',
  updatedAt: '2026-11-30T10:00:00.000Z',
  questions: [
    { id: 'q-who', question: 'Who has the problem?', why: 'It sets the scope.' },
    { id: 'q-why', question: 'Why does it matter?' },
  ],
}

const CURRENT_ROUND: QuestionnaireView = {
  stage: 'problem-definition',
  stageLabel: 'Problem definition',
  sentRounds: [],
  currentRound: { ordinal: 1, questions: QUESTIONS.questions },
}

const SENT_ROUND: QuestionnaireView = {
  stage: 'problem-definition',
  stageLabel: 'Problem definition',
  sentRounds: [
    {
      ordinal: 1,
      answers: [
        {
          id: 'q-who',
          question: 'Who has the problem?',
          answer: 'A maintainer who runs the repository alone.',
          answeredAt: '2026-11-30T09:00:00.000Z',
        },
      ],
    },
  ],
  currentRound: {
    ordinal: 2,
    questions: [{ id: 'q-why', question: 'Why does it matter?' }],
  },
}

describe('QuestionnairePanel', () => {
  it('heads the panel with the stage and counts the questions of its round', () => {
    render(
      <QuestionnairePanel
        questionnaire={CURRENT_ROUND}
        busy={false}
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    expect(screen.getByRole('heading', { name: 'Problem definition' })).toBeVisible()
    expect(screen.getByText('2 questions · 0 answered · answer them in any order')).toBeVisible()
    expect(screen.getByRole('textbox', { name: 'Who has the problem?' })).toBeVisible()
    expect(screen.getByRole('textbox', { name: 'Why does it matter?' })).toBeVisible()
  })

  it('counts a box as answered as soon as it holds text', async () => {
    const user = userEvent.setup()
    render(
      <QuestionnairePanel
        questionnaire={CURRENT_ROUND}
        busy={false}
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    await user.type(screen.getByRole('textbox', { name: 'Who has the problem?' }), 'A maintainer.')

    expect(screen.getByText('2 questions · 1 answered · answer them in any order')).toBeVisible()
  })

  it('grows the box with what you type', async () => {
    const user = userEvent.setup()
    render(
      <QuestionnairePanel
        questionnaire={CURRENT_ROUND}
        busy={false}
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    const box = screen.getByRole('textbox', { name: 'Who has the problem?' })
    expect(box).toHaveAttribute('rows', '4')

    await user.click(box)
    await user.paste('A'.repeat(400))

    expect(box).toHaveAttribute('rows', '8')
  })

  it('keeps Send the answers disabled while any box of the round is empty', async () => {
    const user = userEvent.setup()
    render(
      <QuestionnairePanel
        questionnaire={CURRENT_ROUND}
        busy={false}
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    const send = screen.getByRole('button', { name: 'Send the answers' })
    expect(send).toBeDisabled()

    await user.type(screen.getByRole('textbox', { name: 'Who has the problem?' }), 'A maintainer.')

    expect(send).toBeDisabled()
  })

  it('sends every answer of the round in one press', async () => {
    const user = userEvent.setup()
    const onSendAnswers = vi.fn(async () => undefined)
    render(
      <QuestionnairePanel
        questionnaire={CURRENT_ROUND}
        busy={false}
        onSendAnswers={onSendAnswers}
      />,
    )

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

  it('refuses to send the round while the panel is busy', () => {
    render(
      <QuestionnairePanel
        questionnaire={CURRENT_ROUND}
        busy
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    expect(screen.getByRole('button', { name: 'Send the answers' })).toBeDisabled()
    expect(screen.getByRole('textbox', { name: 'Who has the problem?' })).toBeDisabled()
  })

  it('shows a round that was already sent as one row that opens to its answers', async () => {
    const user = userEvent.setup()
    render(
      <QuestionnairePanel
        questionnaire={SENT_ROUND}
        busy={false}
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    const sentRow = screen.getByRole('button', { name: /Round 1 · 1 answer sent/ })
    expect(sentRow).toHaveAttribute('aria-expanded', 'false')
    expect(
      screen.queryByText('A maintainer who runs the repository alone.'),
    ).not.toBeInTheDocument()

    await user.click(sentRow)

    expect(sentRow).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('A maintainer who runs the repository alone.')).toBeVisible()
  })

  it('shows no boxes once every round of the stage was sent', () => {
    render(
      <QuestionnairePanel
        questionnaire={{ ...SENT_ROUND, currentRound: undefined }}
        busy={false}
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    expect(screen.queryAllByRole('textbox')).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Send the answers' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Round 1 · 1 answer sent/ })).toBeVisible()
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

  const ASKED_AGAIN: PlanningStageQuestions = {
    ...QUESTIONS,
    questions: [
      {
        id: 'q-who',
        question: 'Who has the problem?',
        answer: 'A maintainer.',
        answeredAt: '2026-11-30T09:00:00.000Z',
      },
      {
        id: 'q-why',
        question: 'Why does it matter?',
        answer: 'It costs a day.',
        answeredAt: '2026-11-30T09:00:00.000Z',
      },
      { id: 'q-when', question: 'When does it happen?' },
    ],
  }

  it('names the stage the reader is on and the round it is asking', () => {
    expect(
      resolveQuestionnaireView({
        questions: [ASKED_AGAIN],
        epicStage: 'problem-definition',
        selectedRailRow: ROW,
        activeDocument: undefined,
      }),
    ).toStrictEqual({
      stage: 'problem-definition',
      stageLabel: 'Problem definition',
      sentRounds: [
        {
          ordinal: 1,
          answers: [
            {
              id: 'q-who',
              question: 'Who has the problem?',
              answer: 'A maintainer.',
              answeredAt: '2026-11-30T09:00:00.000Z',
            },
            {
              id: 'q-why',
              question: 'Why does it matter?',
              answer: 'It costs a day.',
              answeredAt: '2026-11-30T09:00:00.000Z',
            },
          ],
        },
      ],
      currentRound: { ordinal: 2, questions: [{ id: 'q-when', question: 'When does it happen?' }] },
    })
  })

  it('keeps answers sent at different times in the rounds they were sent in', () => {
    const view = resolveQuestionnaireView({
      questions: [
        {
          ...QUESTIONS,
          questions: [
            {
              id: 'q-who',
              question: 'Who has the problem?',
              answer: 'A maintainer.',
              answeredAt: '2026-11-30T09:00:00.000Z',
            },
            {
              id: 'q-why',
              question: 'Why does it matter?',
              answer: 'It costs a day.',
              answeredAt: '2026-11-30T10:00:00.000Z',
            },
          ],
        },
      ],
      epicStage: 'problem-definition',
      selectedRailRow: ROW,
      activeDocument: undefined,
    })

    expect(view?.sentRounds.map((round) => round.ordinal)).toStrictEqual([1, 2])
    expect(view?.currentRound).toBeUndefined()
  })

  it('asks the round of the stage the reader is on while a question is unanswered', () => {
    expect(
      resolveQuestionnaireView({
        questions: [QUESTIONS],
        epicStage: 'problem-definition',
        selectedRailRow: ROW,
        activeDocument: undefined,
      }),
    ).toStrictEqual({
      stage: 'problem-definition',
      stageLabel: 'Problem definition',
      sentRounds: [],
      currentRound: { ordinal: 1, questions: QUESTIONS.questions },
    })
  })

  it('keeps asking while a question is unanswered even when the document is open', () => {
    expect(
      resolveQuestionnaireView({
        questions: [QUESTIONS],
        epicStage: 'problem-definition',
        selectedRailRow: ROW,
        activeDocument: DOCUMENT,
      }),
    ).not.toBeUndefined()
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
