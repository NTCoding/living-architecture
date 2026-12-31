import { describe, expect, it } from 'vitest'
import { StageThatAsksNothing, scriptedStageWriting } from './scripted-stage-writing'
import type { StageDraftBriefing, StageFollowUpBriefing, StageContext } from './stage-writing'

const OPENING_ROUND = 1
const FOLLOW_UP_ROUND = 2

function problemDefinitionBriefing(): StageContext {
  return {
    stage: 'problem-definition',
    stageRules: undefined,
    sharedRules: '# Rules for every stage\n',
    interviewRules: '# Interviewing\n',
    approvedArtefacts: [],
    paths: [],
    epicTitle: 'A board nobody can read',
    epicSummary: 'The board shows every epic at once.',
  }
}

function problemDefinitionFollowUpBriefing(): StageFollowUpBriefing {
  return {
    stage: 'problem-definition',
    stageRules: undefined,
    sharedRules: '# Rules for every stage\n',
    interviewRules: '# Interviewing\n',
    approvedArtefacts: [],
    paths: [],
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

function deliveryPlanningBriefing(): StageDraftBriefing {
  return {
    stage: 'delivery-planning',
    stageRules: undefined,
    sharedRules: '# Rules for every stage\n',
    interviewRules: '# Interviewing\n',
    approvedArtefacts: [],
    paths: [],
    epicTitle: 'A board nobody can read',
    epicSummary: 'The board shows every epic at once.',
    answeredQuestions: [
      {
        id: 'q-milestones',
        round: OPENING_ROUND,
        question: 'Which milestones end at a point you could show somebody?',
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

describe('scriptedStageWriting.openingQuestions', () => {
  it('returns the four scripted questions of problem definition', async () => {
    const questions = await scriptedStageWriting().openingQuestions(problemDefinitionBriefing())

    expect(questions.map((question) => question.id)).toStrictEqual([
      'q-who',
      'q-what',
      'q-when',
      'q-why',
    ])
    expect(questions[0]?.question).toBe('Who has this problem, and what do they do today instead?')
  })

  it('puts every opening question in round 1', async () => {
    const questions = await scriptedStageWriting().openingQuestions(problemDefinitionBriefing())

    expect(questions.map((question) => question.round)).toStrictEqual([
      OPENING_ROUND,
      OPENING_ROUND,
      OPENING_ROUND,
      OPENING_ROUND,
    ])
  })

  it('returns the scripted questions of delivery planning for another epic', async () => {
    const questions = await scriptedStageWriting().openingQuestions({
      ...problemDefinitionBriefing(),
      stage: 'delivery-planning',
      epicTitle: 'Another epic entirely',
      stageRules: '# delivery-planning\n',
    })

    expect(questions.map((question) => question.id)).toStrictEqual([
      'q-milestones',
      'q-acceptance',
      'q-order',
      'q-cut',
    ])
  })

  it('throws StageThatAsksNothing for a stage without scripted questions', async () => {
    await expect(
      scriptedStageWriting().openingQuestions({
        ...problemDefinitionBriefing(),
        stage: 'task-creation',
      }),
    ).rejects.toThrow(StageThatAsksNothing)
  })
})

describe('scriptedStageWriting.followUpQuestions', () => {
  it('returns the two scripted follow-ups of problem definition', async () => {
    const questions = await scriptedStageWriting().followUpQuestions(
      problemDefinitionFollowUpBriefing(),
    )

    expect(questions.map((question) => question.id)).toStrictEqual([
      'q-who-signs-off',
      'q-what-worst',
    ])
  })

  it('puts every follow-up in round 2', async () => {
    const questions = await scriptedStageWriting().followUpQuestions(
      problemDefinitionFollowUpBriefing(),
    )

    expect(questions.map((question) => question.round)).toStrictEqual([
      FOLLOW_UP_ROUND,
      FOLLOW_UP_ROUND,
    ])
  })

  it('quotes the answer that a follow-up is about', async () => {
    const questions = await scriptedStageWriting().followUpQuestions(
      problemDefinitionFollowUpBriefing(),
    )

    expect(questions[0]?.question).toBe(
      'You wrote “The maintainer, and today they scroll every epic”. Who signs off on a change that person asks for?',
    )
  })

  it('leaves out the follow-up to a question that has no answer', async () => {
    const briefing = problemDefinitionFollowUpBriefing()

    const questions = await scriptedStageWriting().followUpQuestions({
      ...briefing,
      answeredQuestions: briefing.answeredQuestions.filter((question) => question.id === 'q-who'),
    })

    expect(questions.map((question) => question.id)).toStrictEqual(['q-who-signs-off'])
  })

  it('returns no follow-up for a stage without scripted follow-ups', async () => {
    const questions = await scriptedStageWriting().followUpQuestions({
      ...problemDefinitionFollowUpBriefing(),
      stage: 'task-creation',
    })

    expect(questions).toStrictEqual([])
  })
})

describe('scriptedStageWriting.stageDraft', () => {
  it('writes one milestone heading per milestone in the answer', async () => {
    const plan = await scriptedStageWriting().stageDraft(deliveryPlanningBriefing())

    expect(plan.split('\n').filter((line) => line.startsWith('### '))).toStrictEqual([
      '### M1: The waiting state',
      '### M2: The badge',
    ])
  })

  it('writes the answer about acceptance as the acceptance criteria of a deliverable', async () => {
    const plan = await scriptedStageWriting().stageDraft(deliveryPlanningBriefing())

    expect(plan).toContain('#### D1.1: The badge agrees with the list')
    expect(plan).toContain('  - The badge agrees with the list, for a week of mornings.')
  })

  it('writes a delivery plan without milestones when there are no answers', async () => {
    const plan = await scriptedStageWriting().stageDraft({
      ...deliveryPlanningBriefing(),
      answeredQuestions: [],
    })

    expect(plan).toBe('# A board nobody can read\n\n## Milestones and deliverables\n')
  })
})
