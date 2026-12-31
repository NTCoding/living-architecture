import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  DocumentRevision,
  PLANNING_DOCUMENT_TYPES,
  type AgentRequestJob,
  type PlanningDocumentSnapshot,
  type PlanningDocumentType,
  type PlanningStage,
  type PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import {
  CompleteAgentRequest,
  CreateCommentThread,
  EpicRepository,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  RecordAgentEdit,
  WritePlanningDocument,
} from '@software-factory/planning-use-cases'
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
import { onTestFinished } from 'vitest'
import { scriptedStageWriting } from '../scripted-stage-writing'
import { STAGE_INSTRUCTIONS_DIRECTORY } from '../stage-instructions'
import { pendingStageWorkOf, type StageWorkPending, type StageWorkPorts } from '../stage-work'
import type { StageWriting } from '../stage-writing'

export const EPIC_SLUG = 'stage-work-check'
export const STAGE_DIRECTORY = 'problem-definition'
export const PROPOSED_SENTENCE =
  'Maintainers wait on every stage, and nothing says what to write next.'
export const DRAFT_TO_COMMENT_ON = [
  '# Problem Definition: Stage Work Check',
  '',
  '## The problem',
  '',
  PROPOSED_SENTENCE,
  '',
].join('\n')

const PRODUCED_DOC_TYPES: Readonly<Partial<Record<PlanningStage, PlanningDocumentType>>> = {
  'problem-definition': 'problem-definition',
  'solution-exploration': 'solution-exploration',
}

export interface SeededStage {
  readonly artifactsDirectory: string
  readonly storage: GitFilesystemPlanningStorageClient
}

function makeTempDir(): string {
  const directory = mkdtempSync(path.join(tmpdir(), 'sf-stage-work-'))
  onTestFinished(() => {
    rmSync(directory, { recursive: true, force: true })
  })
  return directory
}

function documentSnapshot(
  docType: PlanningDocumentType,
  producedDocType: PlanningDocumentType,
): PlanningDocumentSnapshot {
  const markdown = `# ${docType}\n\n## Scope\n\nAgreed before this stage.\n`
  return {
    epicSlug: EPIC_SLUG,
    docType,
    title: docType,
    markdown,
    revision: DocumentRevision.fromContent(markdown).toString(),
    status: docType === producedDocType ? 'missing' : 'approved',
    updatedAt: '2026-12-04T09:00:00.000Z',
  }
}

function producedDocTypeOf(stage: PlanningStage): PlanningDocumentType {
  const producedDocType = PRODUCED_DOC_TYPES[stage]
  if (producedDocType === undefined) {
    throw new UnknownSeededStage(stage)
  }
  return producedDocType
}

export async function seedStage(
  stage: PlanningStage,
  questions: readonly PlanningStageQuestions[],
  job: AgentRequestJob = 'stage-moved',
): Promise<SeededStage> {
  const artifactsDirectory = path.join(makeTempDir(), 'PRDs')
  const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
  const producedDocType = producedDocTypeOf(stage)
  await storage.saveEpicRecord(
    {
      epic: {
        slug: EPIC_SLUG,
        code: 'EP-1',
        title: 'Stage Work Check',
        summary: 'Prove the stage work the stand-in and the connected agent both make.',
        stage,
        archiveState: 'active',
        githubIssueNumbers: [],
        updatedAt: '2026-12-04T09:00:00.000Z',
      },
      documents: PLANNING_DOCUMENT_TYPES.map((docType) =>
        documentSnapshot(docType, producedDocType),
      ),
      threads: [],
      agentEdits: [],
      questions,
      agentRequests: [{ job, stage }],
    },
    { kind: 'create-new' },
  )
  return { artifactsDirectory, storage }
}

function answeredQuestion(id: string, round: number, question: string, answer: string) {
  return { id, round, question, answer, answeredAt: '2026-12-04T09:02:00.000Z' }
}

export function openedQuestions(): PlanningStageQuestions {
  return {
    epicSlug: EPIC_SLUG,
    stage: STAGE_DIRECTORY,
    updatedAt: '2026-12-04T09:01:00.000Z',
    questions: [
      answeredQuestion('q-who', 1, 'Who has the problem?', 'Maintainers who wait on every stage.'),
      answeredQuestion('q-what', 1, 'What goes wrong?', 'Nothing says what to write next.'),
      answeredQuestion('q-where', 1, 'Where does it happen?', 'In the planning run.'),
      answeredQuestion('q-why', 1, 'Why does it matter?', 'The wait is invisible.'),
    ],
  }
}

export function followedUpQuestions(): PlanningStageQuestions {
  const opening = openedQuestions()
  return {
    ...opening,
    updatedAt: '2026-12-04T09:03:00.000Z',
    questions: [
      ...opening.questions,
      answeredQuestion('q-signs-off', 2, 'Who signs off on that?', 'The maintainer who owns it.'),
      answeredQuestion('q-noticed', 2, 'When did you notice it?', 'On the first lonely epic.'),
    ],
  }
}

export function unansweredQuestions(): PlanningStageQuestions {
  const opening = openedQuestions()
  return {
    ...opening,
    questions: opening.questions.map((question) => ({
      id: question.id,
      round: question.round,
      question: question.question,
    })),
  }
}

class UnknownSeededStage extends Error {
  constructor(stage: PlanningStage) {
    super(`The test seeds no stage document for ${stage}.`)
    this.name = 'UnknownSeededStage'
  }
}

class MissingPendingStageWork extends Error {
  constructor() {
    super('The stage this test seeded waits on the agent for nothing.')
    this.name = 'MissingPendingStageWork'
  }
}

export async function workspaceOf(seeded: SeededStage) {
  return new GetEpicWorkspace(new EpicWorkspaceLoader(seeded.storage)).execute({
    epicSlug: EPIC_SLUG,
  })
}

export async function pendingStageWorkIn(seeded: SeededStage): Promise<StageWorkPending> {
  const pending = pendingStageWorkOf({
    epicSlug: EPIC_SLUG,
    workspace: await workspaceOf(seeded),
    stageInstructionsDirectory: STAGE_INSTRUCTIONS_DIRECTORY,
  })
  if (pending === undefined) {
    throw new MissingPendingStageWork()
  }
  return pending
}

export function portsOf(seeded: SeededStage): StageWorkPorts {
  const epics = new EpicRepository(seeded.storage)
  return {
    artifactsDirectory: seeded.artifactsDirectory,
    nowIso: '2026-12-04T09:05:00.000Z',
    stageInstructionsDirectory: STAGE_INSTRUCTIONS_DIRECTORY,
    writeDocument: new WritePlanningDocument(epics),
    createCommentThread: new CreateCommentThread(epics),
    recordAgentEdit: new RecordAgentEdit(epics),
    completeAgentRequest: new CompleteAgentRequest(epics),
  }
}

export function writingDrafting(markdown: string): StageWriting {
  const scripted = scriptedStageWriting()
  return {
    openingQuestions: scripted.openingQuestions,
    followUpQuestions: scripted.followUpQuestions,
    stageDraft: async () => markdown,
  }
}
