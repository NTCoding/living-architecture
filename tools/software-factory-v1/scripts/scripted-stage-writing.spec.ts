import { describe, expect, it } from 'vitest'
import { StageThatAsksNothing, scriptedStageWriting } from './scripted-stage-writing'
import type {
  StageDeliveryPlanBriefing,
  StageFollowUpBriefing,
  StageQuestionBriefing,
} from './stage-writing'

const OPENING_ROUND = 1
const FOLLOW_UP_ROUND = 2

function problemDefinitionBriefing(): StageQuestionBriefing {
  return {
    stage: 'problem-definition',
    objectives: undefined,
    approvalChecks: undefined,
    approvedArtefacts: [],
    epicTitle: 'A board nobody can read',
    epicSummary: 'The board shows every epic at once.',
    firstAttempt: undefined,
  }
}

function problemDefinitionFollowUpBriefing(): StageFollowUpBriefing {
  return {
    stage: 'problem-definition',
    objectives: undefined,
    approvalChecks: undefined,
    approvedArtefacts: [],
    epicTitle: 'A board nobody can read',
    epicSummary: 'The board shows every epic at once.',
    answeredQuestions: [
      {
        id: 'q-who',
        round: OPENING_ROUND,
        question: 'Who has this problem, and what do they do today instead?',
        why: 'The answer decides whether the problem is real, and for whom.',
        answer: 'The maintainer, and today they scroll every epic.',
        answeredAt: '2026-11-29T09:00:00.000Z',
      },
      {
        id: 'q-what',
        round: OPENING_ROUND,
        question: 'What exactly goes wrong, in the words of the person it happens to?',
        why: 'The draft has to name the problem the way the person feels it.',
        answer: 'Nothing says which epic is waiting, so I open every epic.',
        answeredAt: '2026-11-29T09:01:00.000Z',
      },
    ],
  }
}

function deliveryPlanningBriefing(): StageDeliveryPlanBriefing {
  return {
    stage: 'delivery-planning',
    objectives: undefined,
    approvalChecks: undefined,
    approvedArtefacts: [],
    epicTitle: 'A board nobody can read',
    epicSummary: 'The board shows every epic at once.',
    answeredQuestions: [
      {
        id: 'q-milestones',
        round: OPENING_ROUND,
        question: 'Does each of these milestones end at a point you could show somebody?',
        why: 'The delivery plan is a set of milestones with one outcome each.',
        answer: 'Two milestones, the waiting state and the badge.',
        answeredAt: '2026-11-29T09:00:00.000Z',
      },
      {
        id: 'q-acceptance',
        round: OPENING_ROUND,
        question: 'What has to be true for a milestone to count as done?',
        why: 'The draft writes that as the acceptance criteria of every deliverable.',
        answer: 'The badge agrees with the list, for a week of mornings.',
        answeredAt: '2026-11-29T09:01:00.000Z',
      },
    ],
  }
}

describe('scriptedStageWriting', () => {
  it('opens problem definition on the four questions its script writes down', async () => {
    const questions = await scriptedStageWriting().openingQuestions(problemDefinitionBriefing())

    expect(questions.map((question) => question.id)).toStrictEqual([
      'q-who',
      'q-what',
      'q-when',
      'q-why',
    ])
    expect(questions.map((question) => question.round)).toStrictEqual([
      OPENING_ROUND,
      OPENING_ROUND,
      OPENING_ROUND,
      OPENING_ROUND,
    ])
    expect(questions[0]?.question).toBe('Who has this problem, and what do they do today instead?')
  })

  it('asks the questions its own stage writes down, whatever the epic or the briefing says', async () => {
    const questions = await scriptedStageWriting().openingQuestions({
      ...problemDefinitionBriefing(),
      stage: 'delivery-planning',
      epicTitle: 'Another epic entirely',
      objectives: '# delivery-planning\n',
    })

    expect(questions.map((question) => question.id)).toStrictEqual([
      'q-milestones',
      'q-acceptance',
      'q-order',
      'q-cut',
    ])
  })

  it('refuses a stage that opens on no questions', async () => {
    await expect(
      scriptedStageWriting().openingQuestions({
        ...problemDefinitionBriefing(),
        stage: 'task-creation',
      }),
    ).rejects.toThrow(StageThatAsksNothing)
  })

  it('follows up with the two questions its script writes down, each quoting the answer that came before it', async () => {
    const questions = await scriptedStageWriting().followUpQuestions(
      problemDefinitionFollowUpBriefing(),
    )

    expect(questions.map((question) => question.id)).toStrictEqual([
      'q-who-signs-off',
      'q-what-worst',
    ])
    expect(questions.map((question) => question.round)).toStrictEqual([
      FOLLOW_UP_ROUND,
      FOLLOW_UP_ROUND,
    ])
    expect(questions[0]?.question).toBe(
      'You wrote “The maintainer, and today they scroll every epic”. Who signs off on a change that person asks for?',
    )
  })

  it('follows up only on the answers its own stage reads, so an answer it does not know is not quoted', async () => {
    const questions = await scriptedStageWriting().followUpQuestions({
      ...problemDefinitionFollowUpBriefing(),
      answeredQuestions: [
        {
          id: 'q-who',
          round: OPENING_ROUND,
          question: 'Who has this problem, and what do they do today instead?',
          why: 'The answer decides whether the problem is real, and for whom.',
          answer: 'The maintainer, and today they scroll every epic.',
          answeredAt: '2026-11-29T09:00:00.000Z',
        },
      ],
    })

    expect(questions.map((question) => question.id)).toStrictEqual(['q-who-signs-off'])
  })

  it('asks no follow-ups for a stage whose script has none', async () => {
    const questions = await scriptedStageWriting().followUpQuestions({
      ...problemDefinitionFollowUpBriefing(),
      stage: 'task-creation',
    })

    expect(questions).toStrictEqual([])
  })

  it('writes the delivery plan its script reads off the ids it wrote itself', async () => {
    const plan = await scriptedStageWriting().deliveryPlan(deliveryPlanningBriefing())

    expect(plan.split('\n').filter((line) => line.startsWith('### '))).toStrictEqual([
      '### M1: The waiting state',
      '### M2: The badge',
    ])
  })

  it('puts the words the person wrote under each deliverable as its acceptance criteria', async () => {
    const plan = await scriptedStageWriting().deliveryPlan(deliveryPlanningBriefing())

    expect(plan).toContain('#### D1.1: The badge agrees with the list')
    expect(plan).toContain('  - The badge agrees with the list, for a week of mornings.')
  })

  it('writes a delivery plan with no milestones when its script has no answers to read', async () => {
    const plan = await scriptedStageWriting().deliveryPlan({
      ...deliveryPlanningBriefing(),
      answeredQuestions: [],
    })

    expect(plan).toBe(
      '# A board nobody can read\n\nWritten from your 0 answers.\n\n## Milestones and deliverables\n',
    )
  })
})
