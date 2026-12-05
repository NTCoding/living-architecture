import { afterEach, describe, expect, it, vi } from 'vitest'
import path from 'node:path'
import type { PlanningStage } from '@software-factory/planning-published-language'
import type { StageQuestionCli } from './ai-cli-stage-question-answering'
import { StageThatAsksNothing } from './scripted-stage-writing'
import { StageWithoutObjectives, type StageAnswering } from './model-stage-writing'
import {
  repositoryPathsUnder,
  StageDraftCitesMissingPath,
  type RepositoryPaths,
} from './stage-draft-acceptance'
import { answeringDocumentWith, answeringQuestionsWith } from './stage-draft-fixtures'
import { stageWritingFromEnvironment, stageWritingOf } from './stage-writings'
import type {
  StageDraftBriefing,
  StageFollowUpBriefing,
  StageQuestionBriefing,
} from './stage-writing'

const OPENING_ROUND = 1
const CLI_VARIABLE = 'FACTORY_STAGE_QUESTION_CLI'
const CLI_ARGS_VARIABLE = 'FACTORY_STAGE_QUESTION_CLI_ARGS'
const REPOSITORY_ROOT = path.resolve(import.meta.dirname, '../../..')
const REPOSITORY_PATHS: RepositoryPaths = { pathExists: () => true }
const STAGES_WITH_A_STAGE_FILE: readonly PlanningStage[] = [
  'problem-definition',
  'solution-exploration',
  'prd',
  'architecture',
  'dogfooding',
  'delivery-planning',
]

const DOCUMENT_DRAFT = [
  '# A board nobody can read',
  '',
  '## The maintainer it happens to',
  '',
  'One person opens the board, and every epic they cannot read is a morning lost.',
  '',
].join('\n')

const DELIVERY_PLAN_DRAFT = [
  '# A board nobody can read',
  '',
  '### M1: The badge',
  '',
  '#### D1.1: Show the waiting epic',
  '',
].join('\n')

function draftOf(stage: PlanningStage): string {
  return stage === 'delivery-planning' ? DELIVERY_PLAN_DRAFT : DOCUMENT_DRAFT
}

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

function planBriefing(overrides: Partial<StageDraftBriefing> = {}): StageDraftBriefing {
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

function answeringOnlyWith(answered: StageAnswering): {
  readonly answering: (cli: StageQuestionCli) => StageAnswering
  readonly askedCommands: readonly string[]
} {
  const askedCommands: string[] = []
  return {
    askedCommands,
    answering: (cli) => {
      askedCommands.push(cli.command)
      return answered
    },
  }
}

describe('stageWritingOf', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('opens on the scripted stand-in when the run names no assistant, so no seed or test needs one', async () => {
    const settings = answeringOnlyWith(answeringQuestionsWith(MODEL_ANSWER))

    const questions = await stageWritingOf({
      environment: {},
      cliAnswering: settings.answering,
      repositoryPaths: REPOSITORY_PATHS,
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
    const settings = answeringOnlyWith(answeringQuestionsWith(MODEL_ANSWER))

    const questions = await stageWritingOf({
      environment: { [CLI_VARIABLE]: 'pi' },
      cliAnswering: settings.answering,
      repositoryPaths: REPOSITORY_PATHS,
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

  it('keeps the scripted stand-in for the stage the workflow writes no stage file for', async () => {
    const settings = answeringOnlyWith(answeringQuestionsWith(MODEL_ANSWER))

    await expect(
      stageWritingOf({
        environment: { [CLI_VARIABLE]: 'pi' },
        cliAnswering: settings.answering,
        repositoryPaths: REPOSITORY_PATHS,
      }).openingQuestions(briefing({ stage: 'task-creation', objectives: undefined })),
    ).rejects.toThrow(StageThatAsksNothing)
  })

  it('has the assistant write the follow-ups when the run names one', async () => {
    const settings = answeringOnlyWith(
      answeringQuestionsWith({
        questions: [
          { id: 'who-signs-off', question: 'Who signs off?', why: 'The draft names them.' },
          {
            id: 'what-worst',
            question: 'What is the worst that happens?',
            why: 'The draft sizes it.',
          },
        ],
      }),
    )

    const questions = await stageWritingOf({
      environment: { [CLI_VARIABLE]: 'pi' },
      cliAnswering: settings.answering,
      repositoryPaths: REPOSITORY_PATHS,
    }).followUpQuestions(followUpBriefing())

    expect(settings.askedCommands).toStrictEqual(['pi'])
    expect(questions.map((question) => question.id)).toStrictEqual(['who-signs-off', 'what-worst'])
    expect(questions.map((question) => question.round)).toStrictEqual([2, 2])
  })

  it('keeps the scripted follow-ups for the stage the workflow writes no stage file for', async () => {
    const settings = answeringOnlyWith(answeringQuestionsWith(MODEL_ANSWER))

    const questions = await stageWritingOf({
      environment: { [CLI_VARIABLE]: 'pi' },
      cliAnswering: settings.answering,
      repositoryPaths: REPOSITORY_PATHS,
    }).followUpQuestions(followUpBriefing({ stage: 'planning-complete', objectives: undefined }))

    expect(questions).toStrictEqual([])
  })

  it('has the assistant write the delivery plan when the run names one', async () => {
    const draft = [
      '# A board nobody can read',
      '',
      '### M1: The badge',
      '',
      '#### D1.1: Show the waiting epic',
      '',
    ].join('\n')
    const settings = answeringOnlyWith(answeringDocumentWith(draft))

    const written = await stageWritingOf({
      environment: { [CLI_VARIABLE]: 'pi' },
      cliAnswering: settings.answering,
      repositoryPaths: REPOSITORY_PATHS,
    }).stageDraft(planBriefing())

    expect(settings.askedCommands).toStrictEqual(['pi'])
    expect(written).toBe(draft)
  })

  it('has the assistant write the draft of every stage the workflow writes a stage file for', async () => {
    for (const stage of STAGES_WITH_A_STAGE_FILE) {
      const settings = answeringOnlyWith(answeringDocumentWith(draftOf(stage)))
      const briefingForStage = planBriefing({ stage, answeredQuestions: [] })

      await stageWritingOf({
        environment: { [CLI_VARIABLE]: 'pi' },
        cliAnswering: settings.answering,
        repositoryPaths: REPOSITORY_PATHS,
      }).stageDraft(briefingForStage)

      expect(settings.askedCommands).toStrictEqual(['pi'])
    }
  })

  it('refuses to write a stage with a stage file whose briefing carries no objectives', async () => {
    const settings = answeringOnlyWith(answeringDocumentWith(draftOf('problem-definition')))
    const briefingWithoutObjectives = planBriefing({
      stage: 'problem-definition',
      objectives: undefined,
    })

    await expect(
      stageWritingOf({
        environment: { [CLI_VARIABLE]: 'pi' },
        cliAnswering: settings.answering,
        repositoryPaths: REPOSITORY_PATHS,
      }).stageDraft(briefingWithoutObjectives),
    ).rejects.toThrow(StageWithoutObjectives)
  })

  it('leaves the stage without a stage file to the scripted stand-in, not to the assistant', async () => {
    const settings = answeringOnlyWith(answeringDocumentWith('# nothing'))

    const written = await stageWritingOf({
      environment: { [CLI_VARIABLE]: 'pi' },
      cliAnswering: settings.answering,
      repositoryPaths: REPOSITORY_PATHS,
    }).stageDraft(planBriefing({ stage: 'task-creation' }))

    expect(written).toContain('# A board nobody can read')
    expect(written).toContain('Two milestones, the waiting state and the badge.')
    expect(written).not.toBe('# nothing')
  })

  it('refuses the assistant a draft that cites a record the repository does not have', async () => {
    const citingARecord = [
      DOCUMENT_DRAFT,
      'Deferred work is recorded at `project-memory/ideas/nobody-created-this/` and left there.',
      '',
    ].join('\n')

    await expect(
      stageWritingOf({
        environment: { [CLI_VARIABLE]: 'pi' },
        cliAnswering: answeringOnlyWith(answeringDocumentWith(citingARecord)).answering,
        repositoryPaths: repositoryPathsUnder(REPOSITORY_ROOT),
      }).stageDraft(planBriefing({ stage: 'problem-definition' })),
    ).rejects.toThrow(StageDraftCitesMissingPath)
  })

  it('writes the stage draft from the scripted stand-in when the run names no assistant', async () => {
    const settings = answeringOnlyWith(answeringDocumentWith('# nothing'))

    const written = await stageWritingOf({
      environment: {},
      cliAnswering: settings.answering,
      repositoryPaths: REPOSITORY_PATHS,
    }).stageDraft(planBriefing())

    expect(written).toContain('### M1: The waiting state')
  })

  it('follows up from the scripted stand-in when the run names no assistant', async () => {
    const settings = answeringOnlyWith(answeringQuestionsWith(MODEL_ANSWER))

    const questions = await stageWritingOf({
      environment: {},
      cliAnswering: settings.answering,
      repositoryPaths: REPOSITORY_PATHS,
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
