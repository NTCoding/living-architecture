import { describe, expect, it } from 'vitest'
import {
  Epic,
  PlanningQuestionNotFoundError,
  PlanningStageQuestionsNotFoundError,
  QuestionRoundSizeError,
  StageQuestions,
} from '../index'

const EPIC = {
  slug: 'software-factory-ux',
  code: 'EP-15',
  title: 'Software Factory UX',
  summary: 'Collaborative workspace.',
  stage: 'problem-definition',
  archiveState: 'active',
  githubIssueNumbers: [],
  updatedAt: '2026-11-28T10:00:00.000Z',
} as const

function buildStageQuestions(): StageQuestions {
  return StageQuestions.fromSnapshot({
    epicSlug: 'software-factory-ux',
    stage: 'problem-definition',
    updatedAt: '2026-11-28T10:00:00.000Z',
    firstAttempt: {
      title: 'Three options I would try, from “It costs a day”',
      lines: ['Show it where the person looks.', 'Say it once, when it changes.'],
    },
    questions: [
      {
        id: 'q-who',
        round: 1,
        question: 'Who has the problem?',
        why: 'It decides the scope.',
        options: [{ label: 'Maintainers', detail: 'People who own two repositories.' }],
      },
      {
        id: 'q-why',
        round: 1,
        question: 'Why does it matter?',
        answer: 'It costs a day.',
        answeredAt: '2026-11-28T09:00:00.000Z',
      },
    ],
  })
}

function buildEpicWithQuestions(): Epic {
  return Epic.rehydrate({
    epic: EPIC,
    documents: [],
    threads: [],
    agentEdits: [],
    questions: [buildStageQuestions().toSnapshot()],
    agentRequests: [],
    loadedRevision: 'rev-1',
  })
}

describe('StageQuestions', () => {
  it('answers every question of the round with the one timestamp it was sent at', () => {
    const sent = buildStageQuestions().sendAnswers({
      answers: [
        { questionId: 'q-who', answer: 'Maintainers.' },
        { questionId: 'q-why', answer: 'It costs two days.' },
      ],
      nowIso: '2026-11-28T11:00:00.000Z',
    })

    expect(sent.toSnapshot().questions.map((question) => question.answer)).toStrictEqual([
      'Maintainers.',
      'It costs two days.',
    ])
    expect(sent.toSnapshot().questions.map((question) => question.answeredAt)).toStrictEqual([
      '2026-11-28T11:00:00.000Z',
      '2026-11-28T11:00:00.000Z',
    ])
    expect(sent.toSnapshot().updatedAt).toBe('2026-11-28T11:00:00.000Z')
  })

  it('leaves the questions it came from unchanged', () => {
    const questions = buildStageQuestions()

    questions.sendAnswers({
      answers: [{ questionId: 'q-who', answer: 'Maintainers.' }],
      nowIso: '2026-11-28T11:00:00.000Z',
    })

    expect(questions.toSnapshot().questions[0]?.answer).toBeUndefined()
    expect(questions.toSnapshot().updatedAt).toBe('2026-11-28T10:00:00.000Z')
  })

  it('counts the questions the round still leaves unanswered', () => {
    const questions = buildStageQuestions()
    expect(questions.stage).toBe('problem-definition')
    expect(questions.unansweredCount()).toBe(1)

    const sent = questions.sendAnswers({
      answers: [{ questionId: 'q-who', answer: 'Maintainers.' }],
      nowIso: '2026-11-28T11:00:00.000Z',
    })

    expect(sent.unansweredCount()).toBe(0)
  })

  it('preserves question text, rationale, with option metadata when answering', () => {
    const sent = buildStageQuestions().sendAnswers({
      answers: [{ questionId: 'q-who', answer: 'Both of us.' }],
      nowIso: '2026-11-28T11:00:00.000Z',
    })

    expect(sent.toSnapshot().questions[0]).toStrictEqual({
      id: 'q-who',
      round: 1,
      question: 'Who has the problem?',
      why: 'It decides the scope.',
      options: [{ label: 'Maintainers', detail: 'People who own two repositories.' }],
      answer: 'Both of us.',
      answeredAt: '2026-11-28T11:00:00.000Z',
    })
  })

  it('keeps the first attempt it showed when it answers', () => {
    const sent = buildStageQuestions().sendAnswers({
      answers: [{ questionId: 'q-who', answer: 'Maintainers.' }],
      nowIso: '2026-11-28T11:00:00.000Z',
    })

    expect(sent.toSnapshot().firstAttempt).toStrictEqual({
      title: 'Three options I would try, from “It costs a day”',
      lines: ['Show it where the person looks.', 'Say it once, when it changes.'],
    })
  })

  it('refuses a round that holds a question id it does not hold', () => {
    const questions = buildStageQuestions()

    expect(() =>
      questions.sendAnswers({
        answers: [
          { questionId: 'q-who', answer: 'Maintainers.' },
          { questionId: 'q-nope', answer: 'x' },
        ],
        nowIso: '2026-11-28T11:00:00.000Z',
      }),
    ).toThrow(PlanningQuestionNotFoundError)
    expect(questions.unansweredCount()).toBe(1)
  })
})

function openingRound(idPrefix: string) {
  return [1, 2, 3, 4].map((position) => ({
    id: `${idPrefix}-${String(position)}`,
    round: 1,
    question: `Question ${String(position)}?`,
  }))
}

describe('StageQuestions.parsePublishedRound', () => {
  it('holds the four questions a stage opens on, whatever else the round was sent with', () => {
    const published = StageQuestions.parsePublishedRound({
      epicSlug: 'software-factory-ux',
      stage: 'problem-definition',
      questions: [...openingRound('q'), { id: 'q-follow-up', round: 2, question: 'And then?' }],
      nowIso: '2026-11-28T10:00:00.000Z',
    })

    expect(published.toSnapshot().questions).toHaveLength(5)
    expect(published.toSnapshot().updatedAt).toBe('2026-11-28T10:00:00.000Z')
  })

  it('refuses a round that opens on fewer than four questions', () => {
    expect(() =>
      StageQuestions.parsePublishedRound({
        epicSlug: 'software-factory-ux',
        stage: 'problem-definition',
        questions: openingRound('q').slice(0, 3),
        nowIso: '2026-11-28T10:00:00.000Z',
      }),
    ).toThrow(QuestionRoundSizeError)
  })

  it('names stage, round number, with question count when opening round size is invalid', () => {
    expect(() =>
      StageQuestions.parsePublishedRound({
        epicSlug: 'software-factory-ux',
        stage: 'problem-definition',
        questions: [...openingRound('q'), { id: 'q-extra', round: 1, question: 'Question 5?' }],
        nowIso: '2026-11-28T10:00:00.000Z',
      }),
    ).toThrow("A stage opens on 4 questions, and round 1 of 'problem-definition' holds 5.")
  })

  it('refuses a follow-up round published without the round it follows up on', () => {
    expect(() =>
      StageQuestions.parsePublishedRound({
        epicSlug: 'software-factory-ux',
        stage: 'problem-definition',
        questions: [{ id: 'q-follow-up', round: 2, question: 'And then?' }],
        nowIso: '2026-11-28T10:00:00.000Z',
      }),
    ).toThrow(QuestionRoundSizeError)
  })
})

describe('Epic.sendStageAnswers', () => {
  it('records answers on the matching stage question set returning updated snapshot', () => {
    const epic = buildEpicWithQuestions()

    const sent = epic.sendStageAnswers({
      stage: 'problem-definition',
      answers: [{ questionId: 'q-who', answer: 'Maintainers.' }],
      nowIso: '2026-11-28T11:00:00.000Z',
    })

    expect(sent.questions[0]?.answer).toBe('Maintainers.')
    expect(epic.toQuestionSnapshots()[0]?.questions[0]?.answer).toBe('Maintainers.')
  })

  it('stamps both question set alongside epic snapshot updatedAt with send timestamp', () => {
    const epic = buildEpicWithQuestions()

    epic.sendStageAnswers({
      stage: 'problem-definition',
      answers: [{ questionId: 'q-who', answer: 'Maintainers.' }],
      nowIso: '2026-11-28T11:00:00.000Z',
    })

    expect(epic.toQuestionSnapshots()[0]?.updatedAt).toBe('2026-11-28T11:00:00.000Z')
    expect(epic.toSnapshot().updatedAt).toBe('2026-11-28T11:00:00.000Z')
  })

  it('leaves the other stages alone when a round is sent', () => {
    const epic = Epic.rehydrate({
      epic: EPIC,
      documents: [],
      threads: [],
      agentEdits: [],
      questions: [
        buildStageQuestions().toSnapshot(),
        {
          epicSlug: 'software-factory-ux',
          stage: 'prd',
          updatedAt: '2026-11-28T10:00:00.000Z',
          questions: [{ id: 'q-goal', round: 1, question: 'What is the goal?' }],
        },
      ],
      agentRequests: [],
      loadedRevision: 'rev-1',
    })

    epic.sendStageAnswers({
      stage: 'prd',
      answers: [{ questionId: 'q-goal', answer: 'A workspace.' }],
      nowIso: '2026-11-28T11:00:00.000Z',
    })

    expect(epic.toQuestionSnapshots()[0]?.updatedAt).toBe('2026-11-28T10:00:00.000Z')
    expect(epic.toQuestionSnapshots()[1]?.questions[0]?.answer).toBe('A workspace.')
  })

  it('refuses a question that the stage it is sent to does not hold', () => {
    const epic = buildEpicWithQuestions()

    expect(() =>
      epic.sendStageAnswers({
        stage: 'problem-definition',
        answers: [{ questionId: 'q-nope', answer: 'x' }],
        nowIso: '2026-11-28T11:00:00.000Z',
      }),
    ).toThrow(PlanningQuestionNotFoundError)
  })

  it('refuses a stage that asks no questions', () => {
    const epic = buildEpicWithQuestions()

    expect(() =>
      epic.sendStageAnswers({
        stage: 'prd',
        answers: [{ questionId: 'q-who', answer: 'x' }],
        nowIso: '2026-11-28T11:00:00.000Z',
      }),
    ).toThrow(PlanningStageQuestionsNotFoundError)
  })

  it('retires question rounds for stages producing the written document while keeping remaining stages', () => {
    const epic = Epic.rehydrate({
      epic: EPIC,
      documents: [],
      threads: [],
      agentEdits: [],
      questions: [
        buildStageQuestions().toSnapshot(),
        {
          epicSlug: 'software-factory-ux',
          stage: 'dogfooding',
          updatedAt: '2026-11-28T10:00:00.000Z',
          questions: [{ id: 'q-first-run', round: 1, question: 'What will you run first?' }],
        },
      ],
      agentRequests: [],
      loadedRevision: 'rev-1',
    })

    epic.retireQuestionsForDocument('problem-definition')

    expect(epic.toQuestionSnapshots().map((questions) => questions.stage)).toStrictEqual([
      'dogfooding',
    ])
  })
})

describe('Epic.publishStageQuestions', () => {
  const openingRound = ['q-who', 'q-why', 'q-where', 'q-when'].map((id) => ({
    id,
    round: 1,
    question: `${id}?`,
  }))
  const followUp = { id: 'q-follow-up', round: 2, question: 'How often?' }

  function publishOpeningRound(): Epic {
    const epic = buildEpicWithQuestions()
    epic.publishStageQuestions({
      stage: 'prd',
      questions: openingRound,
      firstAttempt: { title: 'My first attempt', lines: ['Show it on the page.'] },
      nowIso: '2026-11-28T10:00:00.000Z',
    })
    return epic
  }

  function answerEveryQuestion(epic: Epic, answer: string): void {
    epic.sendStageAnswers({
      stage: 'prd',
      answers: openingRound.map((question) => ({ questionId: question.id, answer })),
      nowIso: '2026-11-28T11:00:00.000Z',
    })
  }

  it('keeps the answers sent after the agent read the questions', () => {
    const epic = publishOpeningRound()
    answerEveryQuestion(epic, 'First answer.')
    const readByAgent = epic
      .toQuestionSnapshots()
      .filter((questions) => questions.stage === 'prd')
      .flatMap((questions) => questions.questions)
    answerEveryQuestion(epic, 'Corrected answer.')

    const published = epic.publishStageQuestions({
      stage: 'prd',
      questions: [...readByAgent, followUp],
      nowIso: '2026-11-28T12:00:00.000Z',
    })

    expect(published.questions.map((question) => question.answer)).toStrictEqual([
      'Corrected answer.',
      'Corrected answer.',
      'Corrected answer.',
      'Corrected answer.',
      undefined,
    ])
  })

  it('keeps the first attempt of the opening round when follow-up questions are published', () => {
    const published = publishOpeningRound().publishStageQuestions({
      stage: 'prd',
      questions: [...openingRound, followUp],
      nowIso: '2026-11-28T12:00:00.000Z',
    })

    expect(published.firstAttempt).toStrictEqual({
      title: 'My first attempt',
      lines: ['Show it on the page.'],
    })
  })
})
