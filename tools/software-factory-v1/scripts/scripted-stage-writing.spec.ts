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
        id: 'q-what',
        round: OPENING_ROUND,
        question: 'What goes wrong today?',
        why: 'The document starts with the problem.',
        answer: 'I can’t see which epic waits on me.',
        answeredAt: '2026-11-29T09:00:00.000Z',
      },
      {
        id: 'q-who',
        round: OPENING_ROUND,
        question: 'Who is affected by the problem?',
        why: 'So I know who the epic is for.',
        answer: 'The maintainer.',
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
        id: 'q-first-result',
        round: OPENING_ROUND,
        question: 'Which result do you want to see first?',
        why: 'It becomes the first milestone.',
        answer: 'The list of epics that wait on me. I need it every morning.',
        answeredAt: '2026-11-29T09:00:00.000Z',
      },
      {
        id: 'q-next-result',
        round: OPENING_ROUND,
        question: 'Which result should come after the first one?',
        why: 'It becomes the second milestone.',
        answer: 'The number beside the inbox.',
        answeredAt: '2026-11-29T09:01:00.000Z',
      },
      {
        id: 'q-last-result',
        round: OPENING_ROUND,
        question: 'Which part can we leave out if the work takes too long?',
        why: 'The agents build it last.',
        answer: 'The sound.',
        answeredAt: '2026-11-29T09:02:00.000Z',
      },
      {
        id: 'q-check',
        round: OPENING_ROUND,
        question: 'How do you usually check finished work?',
        why: 'Every ticket describes how to check it.',
        answer: 'I open the inbox and count the epics.',
        answeredAt: '2026-11-29T09:03:00.000Z',
      },
    ],
  }
}

describe('scriptedStageWriting.openingQuestions', () => {
  it('returns the four scripted questions of problem definition', async () => {
    const questions = await scriptedStageWriting().openingQuestions(problemDefinitionBriefing())

    expect(questions.map((question) => question.id)).toStrictEqual([
      'q-what',
      'q-who',
      'q-when',
      'q-why',
    ])
    expect(questions[0]?.question).toBe('What goes wrong today?')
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
      'q-first-result',
      'q-next-result',
      'q-last-result',
      'q-check',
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
      'q-what-last-time',
      'q-who-else',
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
      'You wrote “I can’t see which epic waits on me”. What did you do the last time this happened?',
    )
  })

  it('leaves out the follow-up to a question that has no answer', async () => {
    const briefing = problemDefinitionFollowUpBriefing()

    const questions = await scriptedStageWriting().followUpQuestions({
      ...briefing,
      answeredQuestions: briefing.answeredQuestions.filter((question) => question.id === 'q-who'),
    })

    expect(questions.map((question) => question.id)).toStrictEqual(['q-who-else'])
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
  it('writes a milestone for the first result and one for the next result', async () => {
    const plan = await scriptedStageWriting().stageDraft(deliveryPlanningBriefing())

    expect(plan.split('\n').filter((line) => line.startsWith('### '))).toStrictEqual([
      '### M1: The list of epics that wait on me',
      '### M2: The number beside the inbox',
    ])
  })

  it('writes the part that can be left out as the last deliverable', async () => {
    const plan = await scriptedStageWriting().stageDraft(deliveryPlanningBriefing())

    expect(plan.split('\n').filter((line) => line.startsWith('#### '))).toStrictEqual([
      '#### D1.1: The list of epics that wait on me',
      '#### D2.1: The number beside the inbox',
      '#### D2.2: The sound',
    ])
  })

  it('writes the answer about the check as an acceptance criterion', async () => {
    const plan = await scriptedStageWriting().stageDraft(deliveryPlanningBriefing())

    expect(plan).toContain('- Acceptance criteria:\n  - I open the inbox and count the epics.')
  })

  it('makes each deliverable wait for the one before it', async () => {
    const plan = await scriptedStageWriting().stageDraft(deliveryPlanningBriefing())

    expect(plan.split('\n').filter((line) => /^ {2}- (None|D\d)/u.test(line))).toStrictEqual([
      '  - None',
      '  - D1.1, because it comes first',
      '  - D2.1, because it comes first',
    ])
  })

  it('writes a delivery plan without milestones when there are no answers', async () => {
    const plan = await scriptedStageWriting().stageDraft({
      ...deliveryPlanningBriefing(),
      answeredQuestions: [],
    })

    expect(plan).toBe('# A board nobody can read\n\n## Milestones and deliverables\n')
  })
})
