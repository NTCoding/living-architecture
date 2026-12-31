import { describe, expect, it } from 'vitest'
import {
  problemDefinitionFollowUpBriefing,
  TWO_FOLLOW_UPS,
} from './__fixtures__/problem-definition-briefing'
import { StageFollowUpCountNotTwo, modelStageWriting } from './model-stage-writing'
import { answeringQuestionsWith, REPOSITORY_PATHS } from './stage-draft-fixtures'
import { stageFollowUpPrompt, StageWithoutRules } from './stage-prompts'

describe('modelStageWriting.followUpQuestions', () => {
  it('sends the model the follow-up prompt of the stage', async () => {
    const askedPrompts: string[] = []

    await modelStageWriting(
      answeringQuestionsWith(TWO_FOLLOW_UPS, askedPrompts),
      REPOSITORY_PATHS,
    ).followUpQuestions(problemDefinitionFollowUpBriefing())

    expect(askedPrompts).toStrictEqual([stageFollowUpPrompt(problemDefinitionFollowUpBriefing())])
  })

  it('returns the two follow-ups the model wrote', async () => {
    const questions = await modelStageWriting(
      answeringQuestionsWith(TWO_FOLLOW_UPS),
      REPOSITORY_PATHS,
    ).followUpQuestions(problemDefinitionFollowUpBriefing())

    expect(questions).toStrictEqual(
      TWO_FOLLOW_UPS.questions.map((question) => ({ ...question, round: 2 })),
    )
  })

  it('puts every follow-up in round 2 when the model answers with another round', async () => {
    const questions = await modelStageWriting(
      answeringQuestionsWith({
        questions: TWO_FOLLOW_UPS.questions.map((question) => ({ ...question, round: 7 })),
      }),
      REPOSITORY_PATHS,
    ).followUpQuestions(problemDefinitionFollowUpBriefing())

    expect(questions.map((question) => question.round)).toStrictEqual([2, 2])
  })

  it('throws StageFollowUpCountNotTwo for one follow-up', async () => {
    await expect(
      modelStageWriting(
        answeringQuestionsWith({ questions: TWO_FOLLOW_UPS.questions.slice(0, 1) }),
        REPOSITORY_PATHS,
      ).followUpQuestions(problemDefinitionFollowUpBriefing()),
    ).rejects.toThrow(StageFollowUpCountNotTwo)
  })

  it('throws an error that points at the follow-up it cannot read', async () => {
    await expect(
      modelStageWriting(
        answeringQuestionsWith({ questions: [TWO_FOLLOW_UPS.questions[0], { id: 'no-question' }] }),
        REPOSITORY_PATHS,
      ).followUpQuestions(problemDefinitionFollowUpBriefing()),
    ).rejects.toThrow(/question 2: /u)
  })

  it('throws StageWithoutRules for a briefing without a stage file', async () => {
    await expect(
      modelStageWriting(answeringQuestionsWith(TWO_FOLLOW_UPS), REPOSITORY_PATHS).followUpQuestions(
        {
          ...problemDefinitionFollowUpBriefing(),
          stageRules: undefined,
        },
      ),
    ).rejects.toThrow(StageWithoutRules)
  })
})
