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

const WRAPPING_QUESTIONS = [
  'What has to be true inside an epic before you’d say it is waiting on you, and not on the agents?',
  'Which boards, queues, or tools have you used that already show you what is waiting on you well — and what should I look at, or deliberately leave out?',
  'When you open this in the morning, what do you want to see first, and what would make you stop trusting it and go back to reading every epic?',
  'What should this never do — what would make you switch it off for good?',
]

const OPENING_ROUND_WITH_WRAPPING_QUESTIONS: QuestionnaireView = {
  stage: 'solution-exploration',
  stageLabel: 'Solution exploration',
  currentRound: {
    ordinal: 1,
    answeredAt: undefined,
    firstAttempt: undefined,
    questions: WRAPPING_QUESTIONS.map((question, position) => ({
      id: `q-wrap-${String(position)}`,
      round: 1,
      question,
    })),
  },
  needsAnotherRound: false,
}

const ROUND_CARRYING_A_FIRST_ATTEMPT: QuestionnaireView = {
  stage: 'solution-exploration',
  stageLabel: 'Solution exploration',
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
  it('shows the questions of the stage and nothing between the header and the first question', () => {
    render(
      <QuestionnairePanel
        questionnaire={ROUND_CARRYING_A_FIRST_ATTEMPT}
        busy={false}
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    const countLine = screen.getByText('2 questions · 0 answered')

    expect(
      ['The agent’s first attempt', FIRST_ATTEMPT_TITLE, ...FIRST_ATTEMPT_LINES].filter(
        (copy) => screen.queryByText(copy) !== null,
      ),
    ).toStrictEqual([])
    expect(countLine.closest('header')?.nextElementSibling?.querySelector('section')).toContainElement(
      screen.getByRole('heading', { name: 'Which of these three is closest?' }),
    )
  })

  it('keeps every question whole and every box four lines tall when the labels wrap', () => {
    render(
      <QuestionnairePanel
        questionnaire={OPENING_ROUND_WITH_WRAPPING_QUESTIONS}
        busy={false}
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    for (const question of WRAPPING_QUESTIONS) {
      const label = screen.getByText(question)
      expect(label).toBeVisible()
      expect(label.textContent).toBe(question)
      expect(label).not.toHaveClass('truncate')
      expect(screen.getByRole('textbox', { name: question })).toHaveAttribute('rows', '4')
    }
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
    expect(screen.getByText('2 questions · 0 answered')).toBeVisible()
    expect(screen.getByRole('textbox', { name: 'Who has the problem?' })).toBeVisible()
    expect(screen.getByRole('textbox', { name: 'Why does it matter?' })).toBeVisible()
  })

  it('keeps 6.5px under a question and 22.75px between questions, as the mockup does', () => {
    const { container } = render(
      <QuestionnairePanel
        questionnaire={CURRENT_ROUND}
        busy={false}
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    const questionSections = container.querySelectorAll('.space-y-7 > section')
    expect(questionSections).toHaveLength(2)
    expect(screen.getByRole('textbox', { name: 'Who has the problem?' }).parentElement).toHaveClass(
      'cad-read-crown-answer',
      'mt-2',
    )
  })

  it('asks only the questions still open in a round that was partly answered, and counts the answer', () => {
    render(
      <QuestionnairePanel
        questionnaire={HALF_ANSWERED_ROUND}
        busy={false}
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    expect(screen.getByText('2 questions · 1 answered')).toBeVisible()
    expect(screen.getByRole('textbox', { name: 'Why does it matter?' })).toBeVisible()
    expect(screen.queryByRole('textbox', { name: 'Who has the problem?' })).not.toBeInTheDocument()
  })

  it('heads a follow-up round with the agent saying, in its own voice, what it still needs', () => {
    render(
      <QuestionnairePanel
        questionnaire={FOLLOW_UP_ROUND}
        busy={false}
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    expect(screen.getByText('Two more answers and I can write the draft.')).toBeVisible()
  })

  it('asks the follow-ups on their own, with no row for the answers already sent and no round named', () => {
    const { container } = render(
      <QuestionnairePanel
        questionnaire={FOLLOW_UP_ROUND}
        busy={false}
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    expect(container.textContent).not.toMatch(/round/iu)
    expect(screen.queryByRole('button', { name: /sent/u })).not.toBeInTheDocument()
    expect(
      screen.getByRole('textbox', { name: 'You wrote “A maintainer”. Who signs off?' }),
    ).toBeVisible()
    expect(
      screen.getByRole('textbox', {
        name: 'You said “Nobody can see it”. What is the worst case?',
      }),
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

    expect(screen.getByText('2 questions · 1 answered')).toBeVisible()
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
    expect(box).toHaveClass('min-h-[104px]')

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

  it('shows no boxes once every round of the stage was sent, and no row for what was sent', () => {
    const { container } = render(
      <QuestionnairePanel
        questionnaire={{ ...FOLLOW_UP_ROUND, currentRound: undefined }}
        busy={false}
        onSendAnswers={vi.fn(async () => undefined)}
      />,
    )

    expect(screen.queryAllByRole('textbox')).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Send the answers' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Problem definition' })).toBeVisible()
    expect(container.textContent).not.toMatch(/round|more answers/iu)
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
    ).toBe('2 questions · 2 answered')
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
    ).toBe('Two more answers and I can write the draft.')
  })

  it('asks for one more answer in the singular when that is all the agent needs', () => {
    expect(
      questionnaireHeadline({
        round: {
          ordinal: 2,
          answeredAt: undefined,
          firstAttempt: undefined,
          questions: [{ id: 'q-a', round: 2, question: 'Only one?' }],
        },
        answeredCount: 0,
        needsAnotherRound: true,
      }),
    ).toBe('One more answer and I can write the draft.')
  })

  it('counts in digits what no number word names', () => {
    expect(
      questionnaireHeadline({
        round: {
          ordinal: 2,
          answeredAt: undefined,
          firstAttempt: undefined,
          questions: Array.from({ length: 12 }, (_unused, position) => ({
            id: `q-${String(position)}`,
            round: 2,
            question: 'Another?',
          })),
        },
        answeredCount: 0,
        needsAnotherRound: true,
      }),
    ).toBe('12 more answers and I can write the draft.')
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
      currentRound: {
        ordinal: 2,
        answeredAt: undefined,
        firstAttempt: undefined,
        questions: [{ id: 'q-when', round: 2, question: 'When does it happen?' }],
      },
      needsAnotherRound: true,
    })
  })

  it('carries only the round being asked into the view, never the answers already sent', () => {
    const view = resolveQuestionnaireView({
      questions: [ASKED_AGAIN],
      selectedRailRow: ROW,
    })

    expect(view?.currentRound?.questions.map((question) => question.id)).toStrictEqual(['q-when'])
    expect(Object.keys(view ?? {})).toStrictEqual([
      'stage',
      'stageLabel',
      'currentRound',
      'needsAnotherRound',
    ])
  })

  it('moves on once every question of the round was answered, whenever each answer arrived', () => {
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
