import { afterEach, describe, expect, it, vi } from 'vitest'
import type { StageQuestionCli } from './ai-cli-stage-question-answering'
import type { StageQuestionAnswering } from './model-stage-writing'
import { stageWritingFromEnvironment, stageWritingOf } from './stage-writings'
import type {
  StageDeliveryPlanBriefing,
  StageFollowUpBriefing,
  StageQuestionBriefing,
} from './stage-writing'

const OPENING_ROUND = 1
const CLI_VARIABLE = 'FACTORY_STAGE_QUESTION_CLI'
const CLI_ARGS_VARIABLE = 'FACTORY_STAGE_QUESTION_CLI_ARGS'

const MODEL_ANSWER = {
  questions: [
    { id: 'who', question: 'Who opens the board first?', why: 'The draft names them.' },
    { id: 'what', question: 'What goes wrong there?', why: 'The draft names the problem.' },
    { id: 'when', question: 'When does it go wrong?', why: 'The draft names the moment.' },
    { id: 'why', question: 'What does it cost them?', why: 'The draft names the impact.' },
  ],
}

function briefing(overrides: Partial<StageQuestionBriefing> = {}): StageQuestionBriefing {
  return {
    stage: 'problem-definition',
    objectives: '# problem-definition\n',
    approvalChecks: undefined,
    approvedArtefacts: [],
    epicTitle: 'A board nobody can read',
    epicSummary: 'The board shows every epic at once.',
    firstAttempt: undefined,
    ...overrides,
  }
}

function planBriefing(
  overrides: Partial<StageDeliveryPlanBriefing> = {},
): StageDeliveryPlanBriefing {
  return {
    stage: 'delivery-planning',
    objectives: '# delivery-planning\n',
    approvalChecks: undefined,
    approvedArtefacts: [],
    epicTitle: 'A board nobody can read',
    epicSummary: 'The board shows every epic at once.',
    answeredQuestions: [
      {
        id: 'q-milestones',
        round: 1,
        question: 'Does each of these milestones end at a point you could show somebody?',
        why: 'The delivery plan is a set of milestones with one outcome each.',
        answer: 'Two milestones, the waiting state and the badge.',
        answeredAt: '2026-11-29T09:00:00.000Z',
      },
    ],
    ...overrides,
  }
}

function followUpBriefing(overrides: Partial<StageFollowUpBriefing> = {}): StageFollowUpBriefing {
  return {
    stage: 'problem-definition',
    objectives: '# problem-definition\n',
    approvalChecks: undefined,
    approvedArtefacts: [],
    epicTitle: 'A board nobody can read',
    epicSummary: 'The board shows every epic at once.',
    answeredQuestions: [
      {
        id: 'q-who',
        round: 1,
        question: 'Who has this problem?',
        why: 'The draft names them.',
        answer: 'The maintainer, and nobody else.',
        answeredAt: '2026-11-29T09:00:00.000Z',
      },
    ],
    ...overrides,
  }
}

function answeringOnlyWith(answer: unknown): {
  readonly answering: (cli: StageQuestionCli) => StageQuestionAnswering
  readonly askedCommands: readonly string[]
} {
  const askedCommands: string[] = []
  return {
    askedCommands,
    answering: (cli) => {
      askedCommands.push(cli.command)
      return { answer: async () => answer }
    },
  }
}

describe('stageWritingOf', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('opens on the scripted stand-in when the run names no assistant, so no seed or test needs one', async () => {
    const settings = answeringOnlyWith(MODEL_ANSWER)

    const questions = await stageWritingOf({
      environment: {},
      cliAnswering: settings.answering,
    }).openingQuestions(briefing())

    expect(settings.askedCommands).toStrictEqual([])
    expect(questions.map((question) => question.id)).toStrictEqual([
      'q-who',
      'q-what',
      'q-when',
      'q-why',
    ])
  })

  it('has the assistant write problem definition when the run names one', async () => {
    const settings = answeringOnlyWith(MODEL_ANSWER)

    const questions = await stageWritingOf({
      environment: { [CLI_VARIABLE]: 'pi' },
      cliAnswering: settings.answering,
    }).openingQuestions(briefing())

    expect(settings.askedCommands).toStrictEqual(['pi'])
    expect(questions.map((question) => question.id)).toStrictEqual(['who', 'what', 'when', 'why'])
    expect(questions.map((question) => question.round)).toStrictEqual([
      OPENING_ROUND,
      OPENING_ROUND,
      OPENING_ROUND,
      OPENING_ROUND,
    ])
  })

  it('keeps the scripted stand-in for a stage whose objectives the briefing does not carry', async () => {
    const settings = answeringOnlyWith(MODEL_ANSWER)

    const questions = await stageWritingOf({
      environment: { [CLI_VARIABLE]: 'pi' },
      cliAnswering: settings.answering,
    }).openingQuestions(briefing({ stage: 'solution-exploration', objectives: undefined }))

    expect(settings.askedCommands).toStrictEqual(['pi'])
    expect(questions.map((question) => question.id)).toStrictEqual([
      'q-options',
      'q-constraints',
      'q-evidence',
      'q-risks',
    ])
  })

  it('has the assistant write the follow-ups when the run names one', async () => {
    const settings = answeringOnlyWith({
      questions: [
        { id: 'who-signs-off', question: 'Who signs off?', why: 'The draft names them.' },
        {
          id: 'what-worst',
          question: 'What is the worst that happens?',
          why: 'The draft sizes it.',
        },
      ],
    })

    const questions = await stageWritingOf({
      environment: { [CLI_VARIABLE]: 'pi' },
      cliAnswering: settings.answering,
    }).followUpQuestions(followUpBriefing())

    expect(settings.askedCommands).toStrictEqual(['pi'])
    expect(questions.map((question) => question.id)).toStrictEqual(['who-signs-off', 'what-worst'])
    expect(questions.map((question) => question.round)).toStrictEqual([2, 2])
  })

  it('keeps the scripted follow-ups for a stage whose objectives the briefing does not carry', async () => {
    const settings = answeringOnlyWith(MODEL_ANSWER)

    const questions = await stageWritingOf({
      environment: { [CLI_VARIABLE]: 'pi' },
      cliAnswering: settings.answering,
    }).followUpQuestions(followUpBriefing({ objectives: undefined }))

    expect(questions.map((question) => question.id)).toStrictEqual(['q-who-signs-off'])
  })

  it('has the assistant write the delivery plan when the run names one', async () => {
    const plan = [
      '# A board nobody can read',
      '',
      '### M1: The badge',
      '',
      '#### D1.1: Show the waiting epic',
      '',
    ].join('\n')
    const settings = answeringOnlyWith({ plan })

    const written = await stageWritingOf({
      environment: { [CLI_VARIABLE]: 'pi' },
      cliAnswering: settings.answering,
    }).deliveryPlan(planBriefing())

    expect(settings.askedCommands).toStrictEqual(['pi'])
    expect(written).toBe(plan)
  })

  it('keeps the scripted delivery plan for a stage whose objectives the briefing does not carry', async () => {
    const settings = answeringOnlyWith({ plan: '# nothing' })

    const written = await stageWritingOf({
      environment: { [CLI_VARIABLE]: 'pi' },
      cliAnswering: settings.answering,
    }).deliveryPlan(planBriefing({ objectives: undefined }))

    expect(settings.askedCommands).toStrictEqual(['pi'])
    expect(written).toContain('### M1: The waiting state')
    expect(written).toContain('### M2: The badge')
  })

  it('writes the delivery plan from the scripted stand-in when the run names no assistant', async () => {
    const settings = answeringOnlyWith({ plan: '# nothing' })

    const written = await stageWritingOf({
      environment: {},
      cliAnswering: settings.answering,
    }).deliveryPlan(planBriefing())

    expect(written).toContain('### M1: The waiting state')
  })

  it('follows up from the scripted stand-in when the run names no assistant', async () => {
    const settings = answeringOnlyWith(MODEL_ANSWER)

    const questions = await stageWritingOf({
      environment: {},
      cliAnswering: settings.answering,
    }).followUpQuestions(followUpBriefing())

    expect(questions.map((question) => question.id)).toStrictEqual(['q-who-signs-off'])
  })
})

describe('stageWritingFromEnvironment', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('opens on the scripted stand-in when this shell names no assistant', async () => {
    vi.stubEnv(CLI_VARIABLE, '')
    vi.stubEnv(CLI_ARGS_VARIABLE, '')

    const questions = await stageWritingFromEnvironment().openingQuestions(briefing())

    expect(questions.map((question) => question.id)).toStrictEqual([
      'q-who',
      'q-what',
      'q-when',
      'q-why',
    ])
  })

  it('has the assistant this shell names write the questions', () => {
    vi.stubEnv(CLI_VARIABLE, 'pi')
    vi.stubEnv(CLI_ARGS_VARIABLE, '["--print"]')

    expect(stageWritingFromEnvironment().openingQuestions).toBeTypeOf('function')
  })
})
