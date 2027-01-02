import { describe, expect, it } from 'vitest'
import {
  FOUR_OPENING_QUESTIONS,
  problemDefinitionBriefing,
} from './__fixtures__/problem-definition-briefing'
import {
  StageQuestionCountNotFour,
  UnreadableStageQuestionAnswer,
  modelStageWriting,
} from './model-stage-writing'
import { answeringQuestionsWith, REPOSITORY_PATHS } from './stage-draft-fixtures'
import { stageQuestionPrompt, StageWithoutRules } from './stage-prompts'

describe('modelStageWriting.openingQuestions', () => {
  it('sends the model the opening prompt of the stage', async () => {
    const askedPrompts: string[] = []

    await modelStageWriting(
      answeringQuestionsWith(FOUR_OPENING_QUESTIONS, askedPrompts),
      REPOSITORY_PATHS,
    ).openingQuestions(problemDefinitionBriefing())

    expect(askedPrompts).toStrictEqual([stageQuestionPrompt(problemDefinitionBriefing())])
  })

  it('returns the four questions the model wrote', async () => {
    const questions = await modelStageWriting(
      answeringQuestionsWith(FOUR_OPENING_QUESTIONS),
      REPOSITORY_PATHS,
    ).openingQuestions(problemDefinitionBriefing())

    expect(questions).toStrictEqual(
      FOUR_OPENING_QUESTIONS.questions.map((question) => ({ ...question, round: 1 })),
    )
  })

  it('puts every question in round 1 when the model answers with another round', async () => {
    const questions = await modelStageWriting(
      answeringQuestionsWith({
        questions: FOUR_OPENING_QUESTIONS.questions.map((question) => ({ ...question, round: 7 })),
      }),
      REPOSITORY_PATHS,
    ).openingQuestions(problemDefinitionBriefing())

    expect(questions.map((question) => question.round)).toStrictEqual([1, 1, 1, 1])
  })

  it('throws an error that points at the question it cannot read', async () => {
    await expect(
      modelStageWriting(
        answeringQuestionsWith({ questions: [{ id: 'only-an-id' }] }),
        REPOSITORY_PATHS,
      ).openingQuestions(problemDefinitionBriefing()),
    ).rejects.toThrow(/question 1: /u)
  })

  it('throws an error that points at the second question when only that one is unreadable', async () => {
    await expect(
      modelStageWriting(
        answeringQuestionsWith({
          questions: [
            FOUR_OPENING_QUESTIONS.questions[0],
            { id: 'no-question' },
            ...FOUR_OPENING_QUESTIONS.questions.slice(2),
          ],
        }),
        REPOSITORY_PATHS,
      ).openingQuestions(problemDefinitionBriefing()),
    ).rejects.toThrow(/question 2: /u)
  })

  it('throws an error for an answer that is not a JSON object', async () => {
    await expect(
      modelStageWriting(
        answeringQuestionsWith('four questions, honestly'),
        REPOSITORY_PATHS,
      ).openingQuestions(problemDefinitionBriefing()),
    ).rejects.toThrow(/not a JSON object/u)
  })

  it('throws an error for an answer without a list of questions', async () => {
    await expect(
      modelStageWriting(
        answeringQuestionsWith({ questions: 'who, what, when, why' }),
        REPOSITORY_PATHS,
      ).openingQuestions(problemDefinitionBriefing()),
    ).rejects.toThrow(/no list of questions/u)
  })

  it('throws UnreadableStageQuestionAnswer for a list of plain words', async () => {
    await expect(
      modelStageWriting(
        answeringQuestionsWith({ questions: ['who', 'what', 'when', 'why'] }),
        REPOSITORY_PATHS,
      ).openingQuestions(problemDefinitionBriefing()),
    ).rejects.toThrow(UnreadableStageQuestionAnswer)
  })

  it('throws StageQuestionCountNotFour for three questions', async () => {
    await expect(
      modelStageWriting(
        answeringQuestionsWith({ questions: FOUR_OPENING_QUESTIONS.questions.slice(0, 3) }),
        REPOSITORY_PATHS,
      ).openingQuestions(problemDefinitionBriefing()),
    ).rejects.toThrow(StageQuestionCountNotFour)
  })

  it('throws StageWithoutRules for a briefing without a stage file', async () => {
    await expect(
      modelStageWriting(
        answeringQuestionsWith(FOUR_OPENING_QUESTIONS),
        REPOSITORY_PATHS,
      ).openingQuestions({
        ...problemDefinitionBriefing(),
        stageRules: undefined,
      }),
    ).rejects.toThrow(StageWithoutRules)
  })
})
