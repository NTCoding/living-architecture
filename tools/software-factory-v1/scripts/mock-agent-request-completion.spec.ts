import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createCanonicalIssueFixtures } from '@software-factory/issue-tracking-use-cases'
import type {
  DeliveryTicketDraft,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import {
  ensureJsonIssueTicket,
  writeIssueFixturesFile,
} from '@software-factory/issue-tracking-use-cases/node'
import {
  EpicRepository,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  SendPlanningStageAnswers,
  createCanonicalPlanningFixtures,
  type EpicWorkspaceQueryModel,
} from '@software-factory/planning-use-cases'
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
import {
  DocumentRevision,
  type AgentRequestSnapshot,
  type EpicSnapshot,
  type PlanningDocumentSnapshot,
  type PlanningQuestion,
  type PlanningQuestionAnswer,
  type PlanningStage,
  type PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import { runMockAgentOnce } from './mock-agent'
import { scriptedStageWriting } from './scripted-stage-writing'

const CANONICAL_PROBLEM_DEFINITION_SLUG = 'cross-repo-graph-linking'
const PROBLEM_DEFINITION: PlanningStage = 'problem-definition'
const ANSWERED_AT = '2026-12-04T08:00:00.000Z'

const STAGE_MOVED: AgentRequestSnapshot = { job: 'stage-moved', stage: PROBLEM_DEFINITION }
const ANSWERS_SENT: AgentRequestSnapshot = { job: 'answers-sent', stage: PROBLEM_DEFINITION }

const OPENING_ANSWERS: readonly PlanningQuestionAnswer[] = [
  { questionId: 'q-who', answer: 'The maintainer who owns the board' },
  { questionId: 'q-what', answer: 'The epics waiting on a person are never written down' },
  { questionId: 'q-when', answer: 'Every standup' },
  { questionId: 'q-why', answer: 'Nobody can say what is stuck' },
]

const FOLLOW_UP_ANSWERS: readonly PlanningQuestionAnswer[] = [
  { questionId: 'q-who-signs-off', answer: 'The maintainer signs the change off' },
  { questionId: 'q-what-worst', answer: 'The board is read as the plan when it is not' },
]

const tempDirectories: string[] = []

class MissingCanonicalEpicError extends Error {
  constructor() {
    super('The canonical planning fixtures hold no epic to build the test epic from.')
    this.name = 'MissingCanonicalEpicError'
  }
}

interface StageEpicSeed {
  readonly slug: string
  readonly code: string
  readonly agentRequests: readonly AgentRequestSnapshot[]
  readonly questions?: readonly PlanningStageQuestions[]
}

interface SeededStageWorkspace {
  readonly artifactsDirectory: string
  readonly storage: GitFilesystemPlanningStorageClient
  readonly createDeliveryTicket: (draft: DeliveryTicketDraft) => Promise<TrackedTicket>
}

interface AgentStep {
  readonly moves: readonly string[]
  readonly requests: readonly AgentRequestSnapshot[]
}

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), prefix))
  tempDirectories.push(dir)
  return dir
}

function canonicalProblemDefinitionEpic(): EpicSnapshot {
  const epic = createCanonicalPlanningFixtures().epics.find(
    (candidate) => candidate.slug === CANONICAL_PROBLEM_DEFINITION_SLUG,
  )
  if (epic === undefined) {
    throw new MissingCanonicalEpicError()
  }
  return epic
}

function unwritten(document: PlanningDocumentSnapshot): PlanningDocumentSnapshot {
  const markdown = ''
  return {
    ...document,
    markdown,
    revision: DocumentRevision.fromContent(markdown).toString(),
    status: 'missing',
  }
}

async function seedStageWorkspace(seeds: readonly StageEpicSeed[]): Promise<SeededStageWorkspace> {
  const root = makeTempDir('sf-mock-agent-requests-')
  const artifactsDirectory = path.join(root, 'PRDs')
  const issuesFilePath = path.join(root, 'issues.json')
  const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
  writeIssueFixturesFile(issuesFilePath, createCanonicalIssueFixtures())
  const fixture = createCanonicalPlanningFixtures()
  const template = canonicalProblemDefinitionEpic()
  for (const seed of seeds) {
    await storage.saveEpicRecord(
      {
        epic: {
          ...template,
          slug: seed.slug,
          code: seed.code,
          title: `Request completion ${seed.code}`,
          stage: PROBLEM_DEFINITION,
          githubMilestone: undefined,
          githubIssueNumbers: [],
        },
        documents: fixture.documents
          .filter((document) => document.epicSlug === template.slug)
          .map((document) => ({ ...unwritten(document), epicSlug: seed.slug })),
        threads: [],
        agentEdits: [],
        questions: seed.questions ?? [],
        agentRequests: seed.agentRequests,
      },
      { kind: 'create-new' },
    )
  }
  return {
    artifactsDirectory,
    storage,
    createDeliveryTicket: async (draft) => ensureJsonIssueTicket(issuesFilePath, draft),
  }
}

async function requestsAwaiting(
  seeded: SeededStageWorkspace,
  epicSlug: string,
): Promise<readonly AgentRequestSnapshot[]> {
  const workspace: EpicWorkspaceQueryModel = await new GetEpicWorkspace(
    new EpicWorkspaceLoader(seeded.storage),
  ).execute({ epicSlug })
  return workspace.agentRequests
}

async function agentStepAt(input: {
  readonly seeded: SeededStageWorkspace
  readonly epicSlug: string
  readonly nowIso: string
}): Promise<AgentStep> {
  const moves = await runMockAgentOnce({
    artifactsDirectory: input.seeded.artifactsDirectory,
    createDeliveryTicket: input.seeded.createDeliveryTicket,
    nowIso: input.nowIso,
    stageWriting: scriptedStageWriting(),
  })
  return { moves, requests: await requestsAwaiting(input.seeded, input.epicSlug) }
}

async function personAnswers(input: {
  readonly seeded: SeededStageWorkspace
  readonly epicSlug: string
  readonly answers: readonly PlanningQuestionAnswer[]
  readonly nowIso: string
}): Promise<void> {
  await new SendPlanningStageAnswers(new EpicRepository(input.seeded.storage)).execute({
    epicSlug: input.epicSlug,
    stage: PROBLEM_DEFINITION,
    answers: input.answers,
    nowIso: input.nowIso,
  })
}

function answeredQuestion(input: {
  readonly id: string
  readonly round: number
  readonly question: string
  readonly answer: string
}): PlanningQuestion {
  return {
    id: input.id,
    round: input.round,
    question: input.question,
    answer: input.answer,
    answeredAt: ANSWERED_AT,
  }
}

function openingRoundOf(epicSlug: string): PlanningStageQuestions {
  return {
    epicSlug,
    stage: PROBLEM_DEFINITION,
    updatedAt: ANSWERED_AT,
    questions: [
      answeredQuestion({
        id: 'q-who',
        round: 1,
        question: 'Who has this problem, and what do they do today instead?',
        answer: 'The maintainer who owns the board',
      }),
      answeredQuestion({
        id: 'q-what',
        round: 1,
        question: 'What exactly goes wrong, in the words of the person it happens to?',
        answer: 'The epics waiting on a person are never written down',
      }),
      answeredQuestion({
        id: 'q-when',
        round: 1,
        question: 'When does it happen, and how often?',
        answer: 'Every standup',
      }),
      answeredQuestion({
        id: 'q-why',
        round: 1,
        question: 'Why does it matter enough to spend a stage of planning on it?',
        answer: 'Nobody can say what is stuck',
      }),
    ],
  }
}

function followedUpRoundOf(epicSlug: string): PlanningStageQuestions {
  const opening = openingRoundOf(epicSlug)
  return {
    ...opening,
    questions: [
      ...opening.questions,
      answeredQuestion({
        id: 'q-who-signs-off',
        round: 2,
        question: 'Who signs off on a change that person asks for?',
        answer: 'Feasibility, because nothing writes that state yet.',
      }),
      answeredQuestion({
        id: 'q-what-worst',
        round: 2,
        question: 'What is the worst thing that happens when it goes wrong?',
        answer: 'The board is read as the plan when it is not',
      }),
    ],
  }
}

describe('runMockAgentOnce request completion', () => {
  afterEach(() => {
    for (const dir of tempDirectories.splice(0)) {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('completes the stage-moved request its opening round serves', async () => {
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

  it('empties agentRequests across opening, follow-up, then draft turns', async () => {
    const epicSlug = 'stage-completion-check'
    const seeded = await seedStageWorkspace([
      { slug: epicSlug, code: 'EP-22', agentRequests: [STAGE_MOVED] },
    ])

    expect(
      await agentStepAt({ seeded, epicSlug, nowIso: '2026-12-04T09:00:00.000Z' }),
    ).toStrictEqual({
      moves: [`asked problem-definition of ${epicSlug} its opening round`],
      requests: [],
    })

    await personAnswers({
      seeded,
      epicSlug,
      answers: OPENING_ANSWERS,
      nowIso: '2026-12-04T09:00:10.000Z',
    })
    expect(
      await agentStepAt({ seeded, epicSlug, nowIso: '2026-12-04T09:00:10.000Z' }),
    ).toStrictEqual({
      moves: [],
      requests: [ANSWERS_SENT],
    })
    expect(
      await agentStepAt({ seeded, epicSlug, nowIso: '2026-12-04T09:00:20.000Z' }),
    ).toStrictEqual({
      moves: [
        `asked problem-definition of ${epicSlug} a second round, but the factory was not waiting on stage-moved for problem-definition`,
      ],
      requests: [ANSWERS_SENT],
    })

    await personAnswers({
      seeded,
      epicSlug,
      answers: FOLLOW_UP_ANSWERS,
      nowIso: '2026-12-04T09:00:30.000Z',
    })
    await agentStepAt({ seeded, epicSlug, nowIso: '2026-12-04T09:00:30.000Z' })
    expect(
      await agentStepAt({ seeded, epicSlug, nowIso: '2026-12-04T09:00:40.000Z' }),
    ).toStrictEqual({
      moves: [`drafted problem-definition of ${epicSlug}`],
      requests: [],
    })
  })

  it('logs factory refusal on stale request while completing the remaining epic request', async () => {
    const seeded = await seedStageWorkspace([
      {
        slug: 'refused-completion-check',
        code: 'EP-23',
        agentRequests: [],
        questions: [openingRoundOf('refused-completion-check')],
      },
      {
        slug: 'served-completion-check',
        code: 'EP-24',
        agentRequests: [STAGE_MOVED],
        questions: [openingRoundOf('served-completion-check')],
      },
    ])

    expect(
      await agentStepAt({
        seeded,
        epicSlug: 'served-completion-check',
        nowIso: '2026-12-04T10:00:00.000Z',
      }),
    ).toStrictEqual({ moves: [], requests: [STAGE_MOVED] })

    expect(
      await agentStepAt({
        seeded,
        epicSlug: 'served-completion-check',
        nowIso: '2026-12-04T10:00:05.000Z',
      }),
    ).toStrictEqual({
      moves: [
        'asked problem-definition of refused-completion-check a second round, but the factory was not waiting on stage-moved for problem-definition',
        'asked problem-definition of served-completion-check a second round',
      ],
      requests: [],
    })
    expect(await requestsAwaiting(seeded, 'refused-completion-check')).toStrictEqual([])
  })

  it('completes the answers-sent request a draft with a proposal serves', async () => {
    const epicSlug = 'proposed-wording-check'
    const seeded = await seedStageWorkspace([
      {
        slug: epicSlug,
        code: 'EP-25',
        agentRequests: [ANSWERS_SENT],
        questions: [followedUpRoundOf(epicSlug)],
      },
    ])

    expect(
      await agentStepAt({ seeded, epicSlug, nowIso: '2026-12-04T11:00:00.000Z' }),
    ).toStrictEqual({
      moves: [],
      requests: [ANSWERS_SENT],
    })
    expect(
      await agentStepAt({ seeded, epicSlug, nowIso: '2026-12-04T11:00:05.000Z' }),
    ).toStrictEqual({
      moves: [`drafted problem-definition of ${epicSlug} and proposed a wording`],
      requests: [],
    })
  })
})
