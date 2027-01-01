import { issueBriefing } from './__fixtures__/issue-briefing'
import { scriptedIssue } from './scripted-issue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import path from 'node:path'
import type { PlanningStage } from '@software-factory/planning-published-language'
import { StageThatAsksNothing } from './scripted-stage-writing'
import type { StageAnswering } from './model-stage-writing'
import {
  repositoryPathsUnder,
  StageDraftCitesMissingPath,
  type RepositoryPaths,
} from './stage-draft-acceptance'
import { answeringDocumentWith, answeringQuestionsWith } from './stage-draft-fixtures'
import { StageWithoutRules } from './stage-prompts'
import { stageWritingFromEnvironment, stageWritingOf } from './stage-writings'
import type {
  StageDraftBriefing,
  StageFollowUpBriefing,
  StageContext,
  StageWriting,
} from './stage-writing'

const CLI_VARIABLE = 'FACTORY_STAGE_QUESTION_CLI'
const CLI_ARGS_VARIABLE = 'FACTORY_STAGE_QUESTION_CLI_ARGS'
const REPOSITORY_ROOT = path.resolve(import.meta.dirname, '../../..')
const REPOSITORY_PATHS: RepositoryPaths = {
  pathExists: () => true,
  markdownAt: () => undefined,
}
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

const MODEL_FOLLOW_UPS = {
  questions: [
    { id: 'who-signs-off', question: 'Who signs off?', why: 'The draft names them.' },
    { id: 'what-worst', question: 'What is the worst that happens?', why: 'The draft sizes it.' },
  ],
}

const ASSISTANT_THAT_WRITES_ITS_ARGUMENT =
  "process.stdin.resume().on('end', () => process.stdout.write(process.argv[1]))"

function briefing(overrides: Partial<StageContext> = {}): StageContext {
  return {
    stage: 'problem-definition',
    stageRules: '# problem-definition\n',
    sharedRules: '# Rules for every stage\n',
    interviewRules: '# Interviewing\n',
    approvedArtefacts: [],
    paths: [],
    epicTitle: 'A board nobody can read',
    epicSummary: 'The board shows every epic at once.',
    ...overrides,
  }
}

function planBriefing(overrides: Partial<StageDraftBriefing> = {}): StageDraftBriefing {
  return {
    stage: 'delivery-planning',
    stageRules: '# delivery-planning\n',
    sharedRules: '# Rules for every stage\n',
    interviewRules: '# Interviewing\n',
    approvedArtefacts: [],
    paths: [],
    epicTitle: 'A board nobody can read',
    epicSummary: 'The board shows every epic at once.',
    answeredQuestions: [
      {
        id: 'q-milestones',
        round: 1,
        question: 'Which milestones end at a point you could show somebody?',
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
    stageRules: '# problem-definition\n',
    sharedRules: '# Rules for every stage\n',
    interviewRules: '# Interviewing\n',
    approvedArtefacts: [],
    paths: [],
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

interface WritingWithAssistant {
  readonly writing: StageWriting
  readonly askedCommands: readonly string[]
}

function writingWithAssistant(
  answered: StageAnswering,
  input: {
    readonly environment?: Readonly<Record<string, string>>
    readonly repositoryPaths?: RepositoryPaths
  } = {},
): WritingWithAssistant {
  const askedCommands: string[] = []
  return {
    askedCommands,
    writing: stageWritingOf({
      environment: input.environment ?? { [CLI_VARIABLE]: 'pi' },
      cliAnswering: (cli) => {
        askedCommands.push(cli.command)
        return answered
      },
      repositoryPaths: input.repositoryPaths ?? REPOSITORY_PATHS,
    }),
  }
}

describe('stageWritingOf without an assistant in the environment', () => {
  it('returns the scripted opening questions', async () => {
    const { writing } = writingWithAssistant(answeringQuestionsWith(MODEL_ANSWER), {
      environment: {},
    })

    const questions = await writing.openingQuestions(briefing())

    expect(questions.map((question) => question.id)).toStrictEqual([
      'q-who',
      'q-what',
      'q-when',
      'q-why',
    ])
  })

  it('asks no assistant for the opening questions', async () => {
    const { writing, askedCommands } = writingWithAssistant(answeringQuestionsWith(MODEL_ANSWER), {
      environment: {},
    })

    await writing.openingQuestions(briefing())

    expect(askedCommands).toStrictEqual([])
  })

  it('returns the scripted follow-ups', async () => {
    const { writing } = writingWithAssistant(answeringQuestionsWith(MODEL_ANSWER), {
      environment: {},
    })

    const questions = await writing.followUpQuestions(followUpBriefing())

    expect(questions.map((question) => question.id)).toStrictEqual(['q-who-signs-off'])
  })

  it('returns the scripted draft', async () => {
    const { writing } = writingWithAssistant(answeringDocumentWith('# nothing'), {
      environment: {},
    })

    expect(await writing.stageDraft(planBriefing())).toContain('### M1: The waiting state')
  })
})

describe('stageWritingOf with the assistant pi in the environment', () => {
  it('returns the opening questions that pi wrote', async () => {
    const { writing } = writingWithAssistant(answeringQuestionsWith(MODEL_ANSWER))

    const questions = await writing.openingQuestions(briefing())

    expect(questions).toStrictEqual(
      MODEL_ANSWER.questions.map((question) => ({ ...question, round: 1 })),
    )
  })

  it('asks pi once for the opening questions', async () => {
    const { writing, askedCommands } = writingWithAssistant(answeringQuestionsWith(MODEL_ANSWER))

    await writing.openingQuestions(briefing())

    expect(askedCommands).toStrictEqual(['pi'])
  })

  it('returns the follow-ups that pi wrote', async () => {
    const { writing } = writingWithAssistant(answeringQuestionsWith(MODEL_FOLLOW_UPS))

    const questions = await writing.followUpQuestions(followUpBriefing())

    expect(questions).toStrictEqual(
      MODEL_FOLLOW_UPS.questions.map((question) => ({ ...question, round: 2 })),
    )
  })

  it('asks pi once for the follow-ups', async () => {
    const { writing, askedCommands } = writingWithAssistant(
      answeringQuestionsWith(MODEL_FOLLOW_UPS),
    )

    await writing.followUpQuestions(followUpBriefing())

    expect(askedCommands).toStrictEqual(['pi'])
  })

  it('returns the delivery plan that pi wrote', async () => {
    const { writing } = writingWithAssistant(answeringDocumentWith(DELIVERY_PLAN_DRAFT))

    expect(await writing.stageDraft(planBriefing())).toBe(DELIVERY_PLAN_DRAFT)
  })

  it.each(STAGES_WITH_A_STAGE_FILE)('asks pi once for the draft of %s', async (stage) => {
    const { writing, askedCommands } = writingWithAssistant(answeringDocumentWith(draftOf(stage)))

    await writing.stageDraft(planBriefing({ stage, answeredQuestions: [] }))

    expect(askedCommands).toStrictEqual(['pi'])
  })

  it('throws StageWithoutRules for a briefing without a stage file', async () => {
    const { writing } = writingWithAssistant(answeringDocumentWith(DOCUMENT_DRAFT))

    await expect(
      writing.stageDraft(planBriefing({ stage: 'problem-definition', stageRules: undefined })),
    ).rejects.toThrow(StageWithoutRules)
  })

  it('throws StageDraftCitesMissingPath for a draft that cites a missing record', async () => {
    const citingARecord = [
      DOCUMENT_DRAFT,
      'Deferred work is recorded at `project-memory/ideas/nobody-created-this/` and left there.',
      '',
    ].join('\n')
    const { writing } = writingWithAssistant(answeringDocumentWith(citingARecord), {
      repositoryPaths: repositoryPathsUnder(REPOSITORY_ROOT),
    })

    await expect(writing.stageDraft(planBriefing({ stage: 'problem-definition' }))).rejects.toThrow(
      StageDraftCitesMissingPath,
    )
  })
})

describe('stageWritingOf for a GitHub issue', () => {
  it('returns the issue that pi wrote', async () => {
    const { writing } = writingWithAssistant(answeringDocumentWith('# Build the store'))

    expect(await writing.deliverableIssue(issueBriefing())).toBe('# Build the store')
  })

  it('returns the scripted issue without an assistant', async () => {
    const { writing } = writingWithAssistant(answeringDocumentWith('# nothing'), {
      environment: {},
    })

    expect(await writing.deliverableIssue(issueBriefing())).toBe(scriptedIssue(issueBriefing()))
  })
})

describe('stageWritingOf for a comment', () => {
  it('returns the replies that pi wrote', async () => {
    const replies = { replies: [{ threadId: 'T-01', body: 'Changed.' }] }
    const { writing } = writingWithAssistant(answeringQuestionsWith(replies))

    expect(await writing.commentReplies?.('the comments')).toStrictEqual(replies)
  })

  it('leaves comments to a person without an assistant', () => {
    const { writing } = writingWithAssistant(answeringQuestionsWith(MODEL_ANSWER), {
      environment: {},
    })

    expect(writing.commentReplies).toBeUndefined()
  })
})

describe('stageWritingOf with the assistant pi for a stage without a stage file', () => {
  it('throws StageThatAsksNothing for the opening questions of task-creation', async () => {
    const { writing } = writingWithAssistant(answeringQuestionsWith(MODEL_ANSWER))

    await expect(
      writing.openingQuestions(briefing({ stage: 'task-creation', stageRules: undefined })),
    ).rejects.toThrow(StageThatAsksNothing)
  })

  it('returns no follow-ups for planning-complete', async () => {
    const { writing } = writingWithAssistant(answeringQuestionsWith(MODEL_ANSWER))

    expect(
      await writing.followUpQuestions(
        followUpBriefing({ stage: 'planning-complete', stageRules: undefined }),
      ),
    ).toStrictEqual([])
  })

  it('returns the scripted draft for task-creation', async () => {
    const { writing } = writingWithAssistant(answeringDocumentWith('# nothing'))

    const written = await writing.stageDraft(planBriefing({ stage: 'task-creation' }))

    expect(written).toContain('# A board nobody can read')
    expect(written).toContain('Two milestones, the waiting state and the badge.')
  })

  it('does not return the draft of the assistant for task-creation', async () => {
    const { writing } = writingWithAssistant(answeringDocumentWith('# nothing'))

    expect(await writing.stageDraft(planBriefing({ stage: 'task-creation' }))).not.toBe('# nothing')
  })
})

describe('stageWritingFromEnvironment', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('returns the scripted opening questions when the shell names no assistant', async () => {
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

  it('returns the opening questions that the assistant in the shell wrote', async () => {
    vi.stubEnv(CLI_VARIABLE, process.execPath)
    vi.stubEnv(
      CLI_ARGS_VARIABLE,
      JSON.stringify(['-e', ASSISTANT_THAT_WRITES_ITS_ARGUMENT, JSON.stringify(MODEL_ANSWER)]),
    )

    const questions = await stageWritingFromEnvironment().openingQuestions(briefing())

    expect(questions.map((question) => question.id)).toStrictEqual(['who', 'what', 'when', 'why'])
  })
})
