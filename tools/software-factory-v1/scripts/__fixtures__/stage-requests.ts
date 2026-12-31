import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { onTestFinished } from 'vitest'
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
import { runMockAgentOnce } from '../mock-agent'
import { scriptedStageWriting } from '../scripted-stage-writing'

const CANONICAL_PROBLEM_DEFINITION_SLUG = 'cross-repo-graph-linking'
const PROBLEM_DEFINITION: PlanningStage = 'problem-definition'
const ANSWERED_AT = '2026-12-04T08:00:00.000Z'

export const STAGE_MOVED: AgentRequestSnapshot = { job: 'stage-moved', stage: PROBLEM_DEFINITION }
export const ANSWERS_SENT: AgentRequestSnapshot = { job: 'answers-sent', stage: PROBLEM_DEFINITION }

export const OPENING_ANSWERS: readonly PlanningQuestionAnswer[] = [
  { questionId: 'q-who', answer: 'The maintainer who owns the board' },
  { questionId: 'q-what', answer: 'The epics waiting on a person are never written down' },
  { questionId: 'q-when', answer: 'Every standup' },
  { questionId: 'q-why', answer: 'Nobody can say what is stuck' },
]

export const FOLLOW_UP_ANSWERS: readonly PlanningQuestionAnswer[] = [
  { questionId: 'q-who-signs-off', answer: 'The maintainer signs the change off' },
  { questionId: 'q-what-worst', answer: 'The board is read as the plan when it is not' },
]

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

export interface SeededStageWorkspace {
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
  onTestFinished(() => {
    rmSync(dir, { recursive: true, force: true })
  })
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

export async function seedStageWorkspace(
  seeds: readonly StageEpicSeed[],
): Promise<SeededStageWorkspace> {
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

export async function requestsAwaiting(
  seeded: SeededStageWorkspace,
  epicSlug: string,
): Promise<readonly AgentRequestSnapshot[]> {
  const workspace: EpicWorkspaceQueryModel = await new GetEpicWorkspace(
    new EpicWorkspaceLoader(seeded.storage),
  ).execute({ epicSlug })
  return workspace.agentRequests
}

export async function agentStepAt(input: {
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

export async function personAnswers(input: {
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

export function openingRoundOf(epicSlug: string): PlanningStageQuestions {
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

export function followedUpRoundOf(epicSlug: string): PlanningStageQuestions {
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
