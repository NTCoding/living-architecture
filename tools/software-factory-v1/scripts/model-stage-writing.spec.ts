import { describe, expect, it } from 'vitest'
import {
  StageFollowUpCountNotTwo,
  StageQuestionCountNotFour,
  StageWithoutObjectives,
  UnreadableStageQuestionAnswer,
  modelStageWriting,
  stageFollowUpPrompt,
  stageQuestionPrompt,
  type StageQuestionAnswering,
} from './model-stage-writing'
import type { StageFollowUpBriefing, StageQuestionBriefing } from './stage-writing'

const OPENING_ROUND = 1
const OBJECTIVES = ['# problem-definition', '', '### W1 — Who', 'The people affected.'].join('\n')

const FOUR_ANSWERS = {
  questions: [
    { id: 'board-reader', question: 'Who opens the board first?', why: 'The draft names them.' },
    { id: 'what-wrong', question: 'What goes wrong there?', why: 'The draft names the problem.' },
    { id: 'where-shown', question: 'Where do they see it?', why: 'The draft names the place.' },
    { id: 'why-cost', question: 'What does it cost them?', why: 'The draft names the impact.' },
  ],
}

function problemDefinitionBriefing(): StageQuestionBriefing {
  return {
    stage: 'problem-definition',
    objectives: OBJECTIVES,
    approvalChecks: undefined,
    approvedArtefacts: [],
    epicTitle: 'A board nobody can read',
    epicSummary: 'The board shows every epic at once, so the one that needs work is lost.',
    firstAttempt: undefined,
  }
}

function answeringWith(answer: unknown): StageQuestionAnswering {
  return { answer: async () => answer }
}

const ANSWERS_SENT = [
  {
    id: 'board-reader',
    round: 1,
    question: 'Who opens the board first?',
    why: 'The draft names them.',
    answer: 'The maintainer, and nobody else.',
    answeredAt: '2026-11-29T09:00:00.000Z',
  },
  {
    id: 'what-wrong',
    round: 1,
    question: 'What goes wrong there?',
    why: 'The draft names the problem.',
    answer: 'Nothing says which epic waits on me, so I open every one.',
    answeredAt: '2026-11-29T09:01:00.000Z',
  },
]

const TWO_FOLLOW_UPS = {
  questions: [
    {
      id: 'who-signs-off',
      question:
        'You wrote “The maintainer, and nobody else”. Who signs off on a change they ask for?',
      why: 'The draft names who can say yes.',
    },
    {
      id: 'what-worst',
      question: 'You said “Nothing says which epic waits on me”. What is the worst that happens?',
      why: 'The draft sizes the consequence.',
    },
  ],
}

function problemDefinitionFollowUpBriefing(): StageFollowUpBriefing {
  return {
    stage: 'problem-definition',
    objectives: OBJECTIVES,
    approvalChecks: undefined,
    approvedArtefacts: [],
    epicTitle: 'A board nobody can read',
    epicSummary: 'The board shows every epic at once, so the one that needs work is lost.',
    answeredQuestions: ANSWERS_SENT,
  }
}

describe('modelStageWriting', () => {
  it('asks the model for the stage and reads its four questions as the round the stage opens in', async () => {
    const askedPrompts: string[] = []
    const answering: StageQuestionAnswering = {
      answer: async (prompt) => {
        askedPrompts.push(prompt)
        return FOUR_ANSWERS
      },
    }

    const questions = await modelStageWriting(answering).openingQuestions(
      problemDefinitionBriefing(),
    )

    expect(askedPrompts).toStrictEqual([stageQuestionPrompt(problemDefinitionBriefing())])
    expect(questions.map((question) => question.id)).toStrictEqual([
      'board-reader',
      'what-wrong',
      'where-shown',
      'why-cost',
    ])
    expect(questions.map((question) => question.round)).toStrictEqual([1, 1, 1, 1])
  })

  it('keeps what the model said about each question and nothing about the round', async () => {
    const questions = await modelStageWriting(answeringWith(FOUR_ANSWERS)).openingQuestions(
      problemDefinitionBriefing(),
    )

    expect(questions[0]).toStrictEqual({
      id: 'board-reader',
      question: 'Who opens the board first?',
      why: 'The draft names them.',
      round: OPENING_ROUND,
    })
  })

  it('keeps the round the model answered with out of the questions it writes', async () => {
    const questions = await modelStageWriting(
      answeringWith({
        questions: FOUR_ANSWERS.questions.map((question) => ({ ...question, round: 7 })),
      }),
    ).openingQuestions(problemDefinitionBriefing())

    expect(questions.map((question) => question.round)).toStrictEqual([1, 1, 1, 1])
  })

  it('refuses an answer it cannot read as questions', async () => {
    await expect(
      modelStageWriting(answeringWith({ questions: [{ id: 'only-an-id' }] })).openingQuestions(
        problemDefinitionBriefing(),
      ),
    ).rejects.toThrow(/question 1: /u)
  })

  it('says which question of the four it could not read', async () => {
    await expect(
      modelStageWriting(
        answeringWith({
          questions: [
            FOUR_ANSWERS.questions[0],
            { id: 'no-question' },
            ...FOUR_ANSWERS.questions.slice(2),
          ],
        }),
      ).openingQuestions(problemDefinitionBriefing()),
    ).rejects.toThrow(/question 2: /u)
  })

  it('refuses an answer that is not a JSON object', async () => {
    await expect(
      modelStageWriting(answeringWith('four questions, honestly')).openingQuestions(
        problemDefinitionBriefing(),
      ),
    ).rejects.toThrow(/not a JSON object/u)
  })

  it('refuses an answer that carries no list of questions', async () => {
    await expect(
      modelStageWriting(answeringWith({ questions: 'who, what, when, why' })).openingQuestions(
        problemDefinitionBriefing(),
      ),
    ).rejects.toThrow(/no list of questions/u)
  })

  it('refuses a list of questions whose entries are not questions', async () => {
    await expect(
      modelStageWriting(
        answeringWith({ questions: ['who', 'what', 'when', 'why'] }),
      ).openingQuestions(problemDefinitionBriefing()),
    ).rejects.toThrow(UnreadableStageQuestionAnswer)
  })
  it('refuses an answer that is not four questions', async () => {
    await expect(
      modelStageWriting(
        answeringWith({ questions: FOUR_ANSWERS.questions.slice(0, 3) }),
      ).openingQuestions(problemDefinitionBriefing()),
    ).rejects.toThrow(StageQuestionCountNotFour)
  })

  it('refuses to write a stage whose objectives it was not given', async () => {
    await expect(
      modelStageWriting(answeringWith(FOUR_ANSWERS)).openingQuestions({
        ...problemDefinitionBriefing(),
        objectives: undefined,
      }),
    ).rejects.toThrow(StageWithoutObjectives)
  })
})

describe('modelStageWriting, its follow-ups', () => {
  it('asks the model for the follow-ups and reads them as the round after the answers', async () => {
    const askedPrompts: string[] = []
    const answering: StageQuestionAnswering = {
      answer: async (prompt) => {
        askedPrompts.push(prompt)
        return TWO_FOLLOW_UPS
      },
    }

    const questions = await modelStageWriting(answering).followUpQuestions(
      problemDefinitionFollowUpBriefing(),
    )

    expect(askedPrompts).toStrictEqual([stageFollowUpPrompt(problemDefinitionFollowUpBriefing())])
    expect(questions.map((question) => question.id)).toStrictEqual(['who-signs-off', 'what-worst'])
    expect(questions.map((question) => question.round)).toStrictEqual([2, 2])
    expect(questions[0]).toStrictEqual({
      id: 'who-signs-off',
      question:
        'You wrote “The maintainer, and nobody else”. Who signs off on a change they ask for?',
      why: 'The draft names who can say yes.',
      round: 2,
    })
  })

  it('keeps the round the model answered with out of the follow-ups it writes', async () => {
    const questions = await modelStageWriting(
      answeringWith({
        questions: TWO_FOLLOW_UPS.questions.map((question) => ({ ...question, round: 7 })),
      }),
    ).followUpQuestions(problemDefinitionFollowUpBriefing())

    expect(questions.map((question) => question.round)).toStrictEqual([2, 2])
  })

  it('refuses an answer that is not two follow-ups', async () => {
    await expect(
      modelStageWriting(
        answeringWith({ questions: TWO_FOLLOW_UPS.questions.slice(0, 1) }),
      ).followUpQuestions(problemDefinitionFollowUpBriefing()),
    ).rejects.toThrow(StageFollowUpCountNotTwo)
  })

  it('says which follow-up it could not read', async () => {
    await expect(
      modelStageWriting(
        answeringWith({ questions: [TWO_FOLLOW_UPS.questions[0], { id: 'no-question' }] }),
      ).followUpQuestions(problemDefinitionFollowUpBriefing()),
    ).rejects.toThrow(/question 2: /u)
  })

  it('refuses to write follow-ups for a stage whose objectives it was not given', async () => {
    await expect(
      modelStageWriting(answeringWith(TWO_FOLLOW_UPS)).followUpQuestions({
        ...problemDefinitionFollowUpBriefing(),
        objectives: undefined,
      }),
    ).rejects.toThrow(StageWithoutObjectives)
  })
})

describe('stageQuestionPrompt', () => {
  const prompt = stageQuestionPrompt(problemDefinitionBriefing())

  it('carries the stage and the epic the questions are asked about', () => {
    expect(prompt).toContain('the epic has reached problem-definition')
    expect(prompt).toContain('Title: A board nobody can read')
    expect(prompt).toContain(
      'Summary: The board shows every epic at once, so the one that needs work is lost.',
    )
  })

  it('carries the objectives the questions have to satisfy', () => {
    expect(prompt).toContain('### W1 — Who')
    expect(prompt).toContain('The people affected.')
  })

  it('asks for four questions in the shape the app stores', () => {
    expect(prompt).toContain('Write the 4 questions this stage opens on')
    expect(prompt).toContain('{"questions":[{"id":"...","question":"...","why":"..."}]}')
    expect(prompt).toContain('with exactly 4 questions')
  })

  it('shows the agent its own first attempt when it made one', () => {
    const withFirstAttempt = stageQuestionPrompt({
      ...problemDefinitionBriefing(),
      firstAttempt: {
        title: 'Three options I would try',
        lines: ['Show it where the person already looks.'],
      },
    })

    expect(withFirstAttempt).toContain('Your own first attempt at this stage')
    expect(withFirstAttempt).toContain('Three options I would try')
    expect(withFirstAttempt).toContain('Show it where the person already looks.')
  })

  it('says nothing about a first attempt that was never made', () => {
    expect(prompt).not.toContain('Your own first attempt')
  })

  it('carries the documents approved before the stage, one heading each', () => {
    const withArtefacts = stageQuestionPrompt({
      ...problemDefinitionBriefing(),
      stage: 'prd',
      approvedArtefacts: [
        {
          documentType: 'problem-definition',
          markdown: '# problem-definition\n\nNobody sees it.\n',
        },
        { documentType: 'solution-exploration', markdown: '# solution-exploration\n' },
      ],
    })

    expect(withArtefacts).toContain(
      'The documents approved before this stage, in the order they were approved:',
    )
    expect(withArtefacts).toContain(
      '### problem-definition\n\n# problem-definition\n\nNobody sees it.',
    )
    expect(withArtefacts).toContain('### solution-exploration\n\n# solution-exploration\n')
    expect(withArtefacts).not.toContain('characters that the interview leaves out')
  })

  it('says nothing about approved documents when there are none', () => {
    expect(prompt).not.toContain('The documents approved before this stage')
  })

  it('says in the prompt how much of a long document it left out', () => {
    const withLongArtefact = stageQuestionPrompt({
      ...problemDefinitionBriefing(),
      approvedArtefacts: [{ documentType: 'problem-definition', markdown: 'A'.repeat(12_050) }],
    })

    expect(withLongArtefact).toContain('A'.repeat(12_000))
    expect(withLongArtefact).not.toContain('A'.repeat(12_001))
    expect(withLongArtefact).toContain('continues for 50 characters that the interview leaves out')
    expect(withLongArtefact).toContain('it carries 12000 of each document')
  })

  it('keeps the approval checks in view beside the objectives that drive the questions', () => {
    const withChecks = stageQuestionPrompt({
      ...problemDefinitionBriefing(),
      stage: 'prd',
      approvalChecks: '## Approval checks\n\n- The PRD names one decision.\n',
    })

    expect(withChecks).toContain(
      'The approval checks the person will apply to the document this stage writes. They decide nothing about which questions you ask, but keep them in view, so an answer that cannot survive them is challenged now:',
    )
    expect(withChecks).toContain('## Approval checks\n\n- The PRD names one decision.')
    expect(withChecks.indexOf('### W1 — Who')).toBeLessThan(
      withChecks.indexOf('## Approval checks'),
    )
  })

  it('says nothing about approval checks for a stage that has none', () => {
    expect(prompt).not.toContain('The approval checks the person will apply')
  })
})

describe('stageFollowUpPrompt', () => {
  const prompt = stageFollowUpPrompt(problemDefinitionFollowUpBriefing())

  it('carries the stage and the epic the follow-ups are asked about', () => {
    expect(prompt).toContain('the epic has reached problem-definition')
    expect(prompt).toContain('Title: A board nobody can read')
  })

  it('carries the answers the person just sent, question and answer together', () => {
    expect(prompt).toContain('The answers the person has sent you, in the order you asked:')
    expect(prompt).toContain('Q: Who opens the board first?')
    expect(prompt).toContain('A: The maintainer, and nobody else.')
    expect(prompt.indexOf('Who opens the board first?')).toBeLessThan(
      prompt.indexOf('What goes wrong there?'),
    )
  })

  it('carries the objectives the follow-ups have to satisfy', () => {
    expect(prompt).toContain('### W1 — Who')
    expect(prompt).toContain('The people affected.')
  })

  it('asks for two follow-ups that quote the answer they came from', () => {
    expect(prompt).toContain('Write the 2 questions you still need answered')
    expect(prompt).toContain('Each question quotes the answer it came from')
    expect(prompt).toContain('Do not ask again what an answer above already says.')
    expect(prompt).toContain('with exactly 2 questions')
  })

  it('carries the documents approved before the stage, one heading each', () => {
    const withArtefacts = stageFollowUpPrompt({
      ...problemDefinitionFollowUpBriefing(),
      stage: 'prd',
      approvedArtefacts: [
        {
          documentType: 'problem-definition',
          markdown: '# problem-definition\n\nNobody sees it.\n',
        },
      ],
    })

    expect(withArtefacts).toContain('### problem-definition\n\n# problem-definition')
  })

  it('keeps the approval checks in view', () => {
    const withChecks = stageFollowUpPrompt({
      ...problemDefinitionFollowUpBriefing(),
      stage: 'prd',
      approvalChecks: '## Approval checks\n\n- The PRD names one decision.\n',
    })

    expect(withChecks).toContain('The approval checks the person will apply')
    expect(withChecks).toContain('## Approval checks\n\n- The PRD names one decision.')
  })

  it('says nothing about a first attempt, because the stage has already shown it', () => {
    expect(prompt).not.toContain('Your own first attempt')
  })
})
