import { describe, expect, it } from 'vitest'
import {
  agentStepAt,
  ANSWERS_SENT,
  FOLLOW_UP_ANSWERS,
  followedUpRoundOf,
  OPENING_ANSWERS,
  openingRoundOf,
  personAnswers,
  requestsAwaiting,
  seedStageWorkspace,
  STAGE_MOVED,
  type SeededStageWorkspace,
} from './__fixtures__/stage-requests'

const FIRST_LOOK = '2026-12-04T10:00:00.000Z'
const FIVE_SECONDS_LATER = '2026-12-04T10:00:05.000Z'

async function stageWithAnsweredOpeningRound(epicSlug: string): Promise<SeededStageWorkspace> {
  const seeded = await seedStageWorkspace([
    { slug: epicSlug, code: 'EP-22', agentRequests: [STAGE_MOVED] },
  ])
  await agentStepAt({ seeded, epicSlug, nowIso: '2026-12-04T09:00:00.000Z' })
  await personAnswers({
    seeded,
    epicSlug,
    answers: OPENING_ANSWERS,
    nowIso: '2026-12-04T09:00:10.000Z',
  })
  return seeded
}

async function stageWithAnsweredFollowUpRound(epicSlug: string): Promise<SeededStageWorkspace> {
  const seeded = await stageWithAnsweredOpeningRound(epicSlug)
  await agentStepAt({ seeded, epicSlug, nowIso: '2026-12-04T09:00:10.000Z' })
  await agentStepAt({ seeded, epicSlug, nowIso: '2026-12-04T09:00:20.000Z' })
  await personAnswers({
    seeded,
    epicSlug,
    answers: FOLLOW_UP_ANSWERS,
    nowIso: '2026-12-04T09:00:30.000Z',
  })
  return seeded
}

async function seedRefusedRequestBesideWaitingOne(input: {
  readonly refused: string
  readonly waiting: string
}): Promise<SeededStageWorkspace> {
  return seedStageWorkspace([
    {
      slug: input.refused,
      code: 'EP-23',
      agentRequests: [],
      questions: [openingRoundOf(input.refused)],
    },
    {
      slug: input.waiting,
      code: 'EP-24',
      agentRequests: [STAGE_MOVED],
      questions: [openingRoundOf(input.waiting)],
    },
  ])
}

describe('runMockAgentOnce request completion', () => {
  it('completes the stage-moved request when it asks the opening round', async () => {
    const seeded = await seedStageWorkspace([
      { slug: 'opening-round-check', code: 'EP-21', agentRequests: [STAGE_MOVED] },
    ])

    expect(
      await agentStepAt({
        seeded,
        epicSlug: 'opening-round-check',
        nowIso: '2026-12-04T09:00:00.000Z',
      }),
    ).toStrictEqual({
      moves: ['asked problem-definition of opening-round-check its opening round'],
      requests: [],
    })
  })

  it('keeps the answers-sent request while it thinks about the opening answers', async () => {
    const epicSlug = 'thinking-about-answers'
    const seeded = await stageWithAnsweredOpeningRound(epicSlug)

    expect(
      await agentStepAt({ seeded, epicSlug, nowIso: '2026-12-04T09:00:10.000Z' }),
    ).toStrictEqual({ moves: [], requests: [ANSWERS_SENT] })
  })

  it('keeps the answers-sent request when it asks the follow-up round', async () => {
    const epicSlug = 'asking-follow-ups'
    const seeded = await stageWithAnsweredOpeningRound(epicSlug)
    await agentStepAt({ seeded, epicSlug, nowIso: '2026-12-04T09:00:10.000Z' })

    expect(
      await agentStepAt({ seeded, epicSlug, nowIso: '2026-12-04T09:00:20.000Z' }),
    ).toStrictEqual({
      moves: [
        `asked problem-definition of ${epicSlug} a second round, but the factory was not waiting on stage-moved for problem-definition`,
      ],
      requests: [ANSWERS_SENT],
    })
  })

  it('completes the answers-sent request when it writes the draft', async () => {
    const epicSlug = 'writing-the-draft'
    const seeded = await stageWithAnsweredFollowUpRound(epicSlug)
    await agentStepAt({ seeded, epicSlug, nowIso: '2026-12-04T09:00:30.000Z' })

    expect(
      await agentStepAt({ seeded, epicSlug, nowIso: '2026-12-04T09:00:40.000Z' }),
    ).toStrictEqual({ moves: [`drafted problem-definition of ${epicSlug}`], requests: [] })
  })

  it('keeps the stage-moved request while it thinks about the follow-up round', async () => {
    const seeded = await seedRefusedRequestBesideWaitingOne({
      refused: 'refused-while-thinking',
      waiting: 'waiting-while-thinking',
    })

    expect(
      await agentStepAt({ seeded, epicSlug: 'waiting-while-thinking', nowIso: FIRST_LOOK }),
    ).toStrictEqual({ moves: [], requests: [STAGE_MOVED] })
  })

  it('completes the request of one epic when the factory refuses that of another', async () => {
    const seeded = await seedRefusedRequestBesideWaitingOne({
      refused: 'refused-completion-check',
      waiting: 'served-completion-check',
    })
    const epicSlug = 'served-completion-check'
    await agentStepAt({ seeded, epicSlug, nowIso: FIRST_LOOK })

    expect(await agentStepAt({ seeded, epicSlug, nowIso: FIVE_SECONDS_LATER })).toStrictEqual({
      moves: [
        'asked problem-definition of refused-completion-check a second round, but the factory was not waiting on stage-moved for problem-definition',
        'asked problem-definition of served-completion-check a second round',
      ],
      requests: [],
    })
  })

  it('adds no request to the epic whose request the factory refused', async () => {
    const seeded = await seedRefusedRequestBesideWaitingOne({
      refused: 'refused-without-request',
      waiting: 'served-without-request',
    })
    const epicSlug = 'refused-without-request'
    await agentStepAt({ seeded, epicSlug, nowIso: FIRST_LOOK })

    await agentStepAt({ seeded, epicSlug, nowIso: FIVE_SECONDS_LATER })

    expect(await requestsAwaiting(seeded, epicSlug)).toStrictEqual([])
  })

  it('keeps the answers-sent request while it thinks about the draft', async () => {
    const epicSlug = 'thinking-about-the-draft'
    const seeded = await seedStageWorkspace([
      {
        slug: epicSlug,
        code: 'EP-25',
        agentRequests: [ANSWERS_SENT],
        questions: [followedUpRoundOf(epicSlug)],
      },
    ])

    expect(await agentStepAt({ seeded, epicSlug, nowIso: FIRST_LOOK })).toStrictEqual({
      moves: [],
      requests: [ANSWERS_SENT],
    })
  })

  it('completes the answers-sent request when the draft has a proposed wording', async () => {
    const epicSlug = 'proposed-wording-check'
    const seeded = await seedStageWorkspace([
      {
        slug: epicSlug,
        code: 'EP-25',
        agentRequests: [ANSWERS_SENT],
        questions: [followedUpRoundOf(epicSlug)],
      },
    ])
    await agentStepAt({ seeded, epicSlug, nowIso: FIRST_LOOK })

    expect(await agentStepAt({ seeded, epicSlug, nowIso: FIVE_SECONDS_LATER })).toStrictEqual({
      moves: [`drafted problem-definition of ${epicSlug} and proposed a wording`],
      requests: [],
    })
  })
})
