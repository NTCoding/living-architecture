import type {
  PlanningStageQuestions,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { QuestionnairePanel } from './questionnaire-panel'
import {
  questionnaireHeadline,
  resolveQuestionnaireView,
  type QuestionnaireView,
} from './questionnaire-view'

const QUESTIONS: PlanningStageQuestions = {
  epicSlug: 'epic-a',
  stage: 'problem-definition',
  updatedAt: '2026-11-30T10:00:00.000Z',
  questions: [
    { id: 'q-who', round: 1, question: 'Who has the problem?', why: 'It sets the scope.' },
    { id: 'q-why', round: 1, question: 'Why does it matter?' },
  ],
}

const CURRENT_ROUND: QuestionnaireView = {
  stage: 'problem-definition',
  stageLabel: 'Problem definition',
  sentRounds: [],
  currentRound: {
    ordinal: 1,
    questions: QUESTIONS.questions,
    answeredAt: undefined,
    firstAttempt: undefined,
  },
  needsAnotherRound: false,
}

const HALF_ANSWERED_ROUND: QuestionnaireView = {
  stage: 'problem-definition',
  stageLabel: 'Problem definition',
  sentRounds: [],
  currentRound: {
    ordinal: 1,
    answeredAt: undefined,
    firstAttempt: undefined,
    questions: [
      {
        id: 'q-who',
        round: 1,
        question: 'Who has the problem?',
        answer: 'A maintainer.',
        answeredAt: '2026-11-30T09:00:00.000Z',
      },
      { id: 'q-why', round: 1, question: 'Why does it matter?' },
    ],
  },
  needsAnotherRound: false,
}

const FOLLOW_UP_ROUND: QuestionnaireView = {
  stage: 'problem-definition',
  stageLabel: 'Problem definition',
  sentRounds: [
    {
      ordinal: 1,
      answeredAt: '2026-11-30T09:00:00.000Z',
      questions: [
        {
          id: 'q-who',
          round: 1,
          question: 'Who has the problem?',
          answer: 'A maintainer who runs the repository alone.',
          answeredAt: '2026-11-30T09:00:00.000Z',
        },
      ],
    },
  ],
  currentRound: {
    ordinal: 2,
    answeredAt: undefined,
    firstAttempt: undefined,
    questions: [
      {
        id: 'q-who-signs-off',
        round: 2,
        question: 'You wrote “A maintainer”. Who signs off?',
      },
      {
        id: 'q-what-worst',
        round: 2,
        question: 'You said “Nobody can see it”. What is the worst case?',
      },
    ],
  },
  needsAnotherRound: true,
}

const FIRST_ATTEMPT_TITLE = 'Three options I would try, from “Nobody can see the flow”'
const FIRST_ATTEMPT_LINES = [
  'Show it where the person already looks.',
  'Say it once, when it changes.',
  'Take the state away.',
]

const OPENING_ROUND_WITH_FIRST_ATTEMPT: QuestionnaireView = {
  stage: 'solution-exploration',
  stageLabel: 'Solution exploration',
  sentRounds: [],
  currentRound: {
    ordinal: 1,
    answeredAt: undefined,
    firstAttempt: { title: FIRST_ATTEMPT_TITLE, lines: FIRST_ATTEMPT_LINES },
    questions: [
      { id: 'q-options', round: 1, question: 'Which of these three is closest?' },
      { id: 'q-constraints', round: 1, question: 'What must any of them work within?' },
    ],
  },
  needsAnotherRound: false,
}

describe('QuestionnairePanel', () => {
  it('shows the agent’s first attempt above the questions of the round it opened on', () => {
    render(
      <QuestionnairePanel
        questionnaire={OPENING_ROUND_WITH_FIRST_ATTEMPT}
        busy={false}
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    const firstAttemptTitle = screen.getByText(FIRST_ATTEMPT_TITLE)
    expect(screen.getByText('The agent’s first attempt')).toBeVisible()
    for (const line of FIRST_ATTEMPT_LINES) {
      expect(screen.getByText(line)).toBeVisible()
    }
    expect(
      firstAttemptTitle.compareDocumentPosition(
        screen.getByText('Which of these three is closest?'),
      ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('shows no first attempt on a round the agent opened without one', () => {
    render(
      <QuestionnairePanel
        questionnaire={FOLLOW_UP_ROUND}
        busy={false}
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    expect(screen.queryByText('The agent’s first attempt')).not.toBeInTheDocument()
  })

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

  it('asks only the questions still open in a round that was partly answered, and counts the answer', () => {
    render(
      <QuestionnairePanel
        questionnaire={HALF_ANSWERED_ROUND}
        busy={false}
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    expect(screen.getByText('2 questions · 1 answered · answer them in any order')).toBeVisible()
    expect(screen.getByRole('textbox', { name: 'Why does it matter?' })).toBeVisible()
    expect(screen.queryByRole('textbox', { name: 'Who has the problem?' })).not.toBeInTheDocument()
  })

  it('heads a follow-up round with what the agent still needs before it writes', () => {
    render(
      <QuestionnairePanel
        questionnaire={FOLLOW_UP_ROUND}
        busy={false}
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    expect(
      screen.getByText('Round 2 · the agent needs 2 more answers before it writes the draft'),
    ).toBeVisible()
  })

  it('shows the round already sent above the follow-ups, closed, count and all', () => {
    render(
      <QuestionnairePanel
        questionnaire={FOLLOW_UP_ROUND}
        busy={false}
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    const sentRow = screen.getByRole('button', { name: /Round 1 · 1 answer sent/ })

    expect(sentRow).toHaveAttribute('aria-expanded', 'false')
    expect(
      screen.getByRole('textbox', { name: 'You wrote “A maintainer”. Who signs off?' }),
    ).toBeVisible()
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
    expect(box).toHaveAttribute('rows', '3')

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

  it('sends only the questions still open in a round that was partly answered', async () => {
    const user = userEvent.setup()
    const onSendAnswers = vi.fn(async () => undefined)
    render(
      <QuestionnairePanel
        questionnaire={HALF_ANSWERED_ROUND}
        busy={false}
        onSendAnswers={onSendAnswers}
      />,
    )

    await user.type(screen.getByRole('textbox', { name: 'Why does it matter?' }), 'It costs a day.')
    await user.click(screen.getByRole('button', { name: 'Send the answers' }))

    await waitFor(() => {
      expect(onSendAnswers).toHaveBeenCalledWith([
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
        questionnaire={FOLLOW_UP_ROUND}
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
        questionnaire={{ ...FOLLOW_UP_ROUND, currentRound: undefined }}
        busy={false}
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    expect(screen.queryAllByRole('textbox')).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Send the answers' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Round 1 · 1 answer sent/ })).toBeVisible()
  })
})

describe('questionnaireHeadline', () => {
  it('counts the answers of a first round in whatever order they come', () => {
    expect(
      questionnaireHeadline({
        round: {
          ordinal: 1,
          answeredAt: undefined,
          firstAttempt: undefined,
          questions: QUESTIONS.questions,
        },
        answeredCount: 2,
        needsAnotherRound: false,
      }),
    ).toBe('2 questions · 2 answered · answer them in any order')
  })

  it('says how many more answers the agent needs before it writes the draft', () => {
    expect(
      questionnaireHeadline({
        round: {
          ordinal: 2,
          answeredAt: undefined,
          firstAttempt: undefined,
          questions: [
            { id: 'q-a', round: 2, question: 'First?' },
            { id: 'q-b', round: 2, question: 'Second?' },
          ],
        },
        answeredCount: 0,
        needsAnotherRound: true,
      }),
    ).toBe('Round 2 · the agent needs 2 more answers before it writes the draft')
  })
})

describe('resolveQuestionnaireView', () => {
  const ROW: PlanningStageRailRow = {
    stage: 'problem-definition',
    ordinal: 1,
    label: 'Problem definition',
    agentWork: '',
    documentType: 'problem-definition',
    state: 'current',
    phase: { status: 'preparing', preparation: 'questionnaire', waitingOn: 'you' },
  }

  const ASKED_AGAIN: PlanningStageQuestions = {
    ...QUESTIONS,
    questions: [
      {
        id: 'q-who',
        round: 1,
        question: 'Who has the problem?',
        answer: 'A maintainer.',
        answeredAt: '2026-11-30T09:00:00.000Z',
      },
      {
        id: 'q-why',
        round: 1,
        question: 'Why does it matter?',
        answer: 'It costs a day.',
        answeredAt: '2026-11-30T09:00:00.000Z',
      },
      { id: 'q-when', round: 2, question: 'When does it happen?' },
    ],
  }

  it('names the stage the reader is on and the round it is asking', () => {
    expect(
      resolveQuestionnaireView({
        questions: [ASKED_AGAIN],
        selectedRailRow: ROW,
      }),
    ).toStrictEqual({
      stage: 'problem-definition',
      stageLabel: 'Problem definition',
      sentRounds: [
        {
          ordinal: 1,
          answeredAt: '2026-11-30T09:00:00.000Z',
          questions: [
            {
              id: 'q-who',
              round: 1,
              question: 'Who has the problem?',
              answer: 'A maintainer.',
              answeredAt: '2026-11-30T09:00:00.000Z',
            },
            {
              id: 'q-why',
              round: 1,
              question: 'Why does it matter?',
              answer: 'It costs a day.',
              answeredAt: '2026-11-30T09:00:00.000Z',
            },
          ],
        },
      ],
      currentRound: {
        ordinal: 2,
        answeredAt: undefined,
        firstAttempt: undefined,
        questions: [{ id: 'q-when', round: 2, question: 'When does it happen?' }],
      },
      needsAnotherRound: true,
    })
  })

  it('keeps answers sent at different times in the round they were asked in', () => {
    const view = resolveQuestionnaireView({
      questions: [
        {
          ...QUESTIONS,
          questions: [
            {
              id: 'q-who',
              round: 1,
              question: 'Who has the problem?',
              answer: 'A maintainer.',
              answeredAt: '2026-11-30T09:00:00.000Z',
            },
            {
              id: 'q-why',
              round: 1,
              question: 'Why does it matter?',
              answer: 'It costs a day.',
              answeredAt: '2026-11-30T10:00:00.000Z',
            },
          ],
        },
      ],
      selectedRailRow: ROW,
    })

    expect(view?.sentRounds.map((round) => round.ordinal)).toStrictEqual([1])
    expect(view?.currentRound).toBeUndefined()
    expect(view?.needsAnotherRound).toBe(true)
  })

  it('reads the four questions a stage opened on as its first round, one answered or not', () => {
    expect(
      resolveQuestionnaireView({
        questions: [
          {
            ...QUESTIONS,
            questions: [
              {
                id: 'q-who',
                round: 1,
                question: 'Who has the problem?',
                answer: 'A maintainer.',
                answeredAt: '2026-11-30T09:00:00.000Z',
              },
              { id: 'q-what', round: 1, question: 'What is the problem?' },
              { id: 'q-where', round: 1, question: 'Where does it happen?' },
              { id: 'q-why', round: 1, question: 'Why does it matter?' },
            ],
          },
        ],
        selectedRailRow: ROW,
      })?.currentRound?.ordinal,
    ).toBe(1)
  })

  it('asks the round of the stage the reader is on while a question is unanswered', () => {
    expect(
      resolveQuestionnaireView({
        questions: [QUESTIONS],
        selectedRailRow: ROW,
      }),
    ).toStrictEqual({
      stage: 'problem-definition',
      stageLabel: 'Problem definition',
      sentRounds: [],
      currentRound: {
        ordinal: 1,
        answeredAt: undefined,
        firstAttempt: undefined,
        questions: QUESTIONS.questions,
      },
      needsAnotherRound: false,
    })
  })

  it('hides the questionnaire once the agent is preparing the round after your answers', () => {
    expect(
      resolveQuestionnaireView({
        questions: [ASKED_AGAIN],
        selectedRailRow: {
          ...ROW,
          phase: { status: 'preparing', preparation: 'questionnaire', waitingOn: 'agent' },
        },
      }),
    ).toBeUndefined()
  })

  it('hides the questionnaire once the stage is drafting', () => {
    expect(
      resolveQuestionnaireView({
        questions: [ASKED_AGAIN],
        selectedRailRow: { ...ROW, phase: { status: 'drafting' } },
      }),
    ).toBeUndefined()
  })

  it('hides the questionnaire when no stage row is selected', () => {
    expect(
      resolveQuestionnaireView({
        questions: [QUESTIONS],
        selectedRailRow: undefined,
      }),
    ).toBeUndefined()
  })

  it('hides the questionnaire when the reader is on another stage', () => {
    expect(
      resolveQuestionnaireView({
        questions: [QUESTIONS],
        selectedRailRow: { ...ROW, stage: 'prd' },
      }),
    ).toBeUndefined()
  })

  it('hides the questionnaire when the stage has none', () => {
    expect(
      resolveQuestionnaireView({
        questions: [],
        selectedRailRow: ROW,
      }),
    ).toBeUndefined()
  })
})
