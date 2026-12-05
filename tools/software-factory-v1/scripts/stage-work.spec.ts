import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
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
import {
  GitFilesystemPlanningStorageClient,
  readGitPrdQuestionsFiles,
} from '@software-factory/planning-use-cases/node'
import { scriptedStageWriting } from './scripted-stage-writing'
import type { StageWriting } from './stage-writing'
import { STAGE_INSTRUCTIONS_DIRECTORY } from './stage-instructions'
import {
  nextStageMove,
  pendingStageWorkOf,
  standInThinkingAt,
  writeStageMove,
  type StageThinking,
  type StageWorkPending,
  type StageWorkPorts,
} from './stage-work'

const EPIC_SLUG = 'stage-work-check'
const STAGE_DIRECTORY = 'problem-definition'
const THINKING_KEY = 'an epic:a stage:follow-up'
const ALREADY_THOUGHT_OVER: StageThinking = { hasThoughtLongEnough: () => true }
const PROPOSED_SENTENCE = 'Maintainers wait on every stage, and nothing says what to write next.'
const DRAFT_TO_COMMENT_ON = [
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

const tempDirectories: string[] = []

interface SeededStage {
  readonly artifactsDirectory: string
  readonly storage: GitFilesystemPlanningStorageClient
}

function makeTempDir(): string {
  const directory = mkdtempSync(path.join(tmpdir(), 'sf-stage-work-'))
  tempDirectories.push(directory)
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

async function seedStage(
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
    { isNew: true },
  )
  return { artifactsDirectory, storage }
}

function answeredQuestion(id: string, round: number, question: string, answer: string) {
  return { id, round, question, answer, answeredAt: '2026-12-04T09:02:00.000Z' }
}

function openedQuestions(): PlanningStageQuestions {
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

function followedUpQuestions(): PlanningStageQuestions {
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

function unansweredQuestions(): PlanningStageQuestions {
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

async function workspaceOf(seeded: SeededStage) {
  return new GetEpicWorkspace(new EpicWorkspaceLoader(seeded.storage)).execute({
    epicSlug: EPIC_SLUG,
  })
}

async function pendingStageWorkIn(seeded: SeededStage): Promise<StageWorkPending> {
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

function portsOf(seeded: SeededStage): StageWorkPorts {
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

function writingDrafting(markdown: string): StageWriting {
  const scripted = scriptedStageWriting()
  return {
    openingQuestions: scripted.openingQuestions,
    followUpQuestions: scripted.followUpQuestions,
    stageDraft: async () => markdown,
  }
}

describe('pendingStageWorkOf', () => {
  afterEach(() => {
    for (const directory of tempDirectories.splice(0)) {
      rmSync(directory, { recursive: true, force: true })
    }
  })

  it('asks the opening round of a stage that has sent no questions yet', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [])

    expect((await pendingStageWorkIn(seeded)).move).toBe('opening round')
  })

  it('asks the follow-up round of a stage whose opening round is answered', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [openedQuestions()])

    expect((await pendingStageWorkIn(seeded)).move).toBe('follow-up round')
  })

  it('writes the draft of a stage whose follow-up round is answered', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [followedUpQuestions()])

    expect((await pendingStageWorkIn(seeded)).move).toBe('draft')
  })

  it('waits for the person while the stage is still being asked', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [unansweredQuestions()])

    expect(
      pendingStageWorkOf({
        epicSlug: EPIC_SLUG,
        workspace: await workspaceOf(seeded),
        stageInstructionsDirectory: STAGE_INSTRUCTIONS_DIRECTORY,
      }),
    ).toBeUndefined()
  })

  it('has no work for a stage whose document is already written', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [followedUpQuestions()])
    const pending = await pendingStageWorkIn(seeded)
    await new WritePlanningDocument(new EpicRepository(seeded.storage)).execute({
      epicSlug: EPIC_SLUG,
      docType: producedDocTypeOf(STAGE_DIRECTORY),
      markdown: '# Problem Definition: Stage Work Check\n\nNothing waits.\n',
      expectedRevision: pending.working.document.revision,
      status: 'draft',
      nowIso: '2026-12-04T09:06:00.000Z',
    })

    expect(
      pendingStageWorkOf({
        epicSlug: EPIC_SLUG,
        workspace: await workspaceOf(seeded),
        stageInstructionsDirectory: STAGE_INSTRUCTIONS_DIRECTORY,
      }),
    ).toBeUndefined()
  })
})

describe('nextStageMove', () => {
  afterEach(() => {
    for (const directory of tempDirectories.splice(0)) {
      rmSync(directory, { recursive: true, force: true })
    }
  })

  it('asks the opening round at once, because nothing has to be read first', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [])

    const line = await nextStageMove({
      epicSlug: EPIC_SLUG,
      workspace: await workspaceOf(seeded),
      ports: portsOf(seeded),
      stageWriting: scriptedStageWriting(),
      thinking: standInThinkingAt(Date.parse('2026-12-04T09:05:00.000Z')),
    })

    expect(line).toBe(`asked ${STAGE_DIRECTORY} of ${EPIC_SLUG} its opening round`)
    const questions = await readGitPrdQuestionsFiles(
      path.join(seeded.artifactsDirectory, EPIC_SLUG),
    )
    expect(questions[0]?.questions).toHaveLength(4)
  })

  it('thinks the follow-up round over before it asks it', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [openedQuestions()])
    const workspace = await workspaceOf(seeded)

    expect(
      await nextStageMove({
        epicSlug: EPIC_SLUG,
        workspace,
        ports: portsOf(seeded),
        stageWriting: scriptedStageWriting(),
        thinking: standInThinkingAt(Date.parse('2026-12-04T09:05:00.000Z')),
      }),
    ).toBeUndefined()

    expect(
      await nextStageMove({
        epicSlug: EPIC_SLUG,
        workspace,
        ports: portsOf(seeded),
        stageWriting: scriptedStageWriting(),
        thinking: standInThinkingAt(Date.parse('2026-12-04T09:05:04.000Z')),
      }),
    ).toBe(`asked ${STAGE_DIRECTORY} of ${EPIC_SLUG} a second round`)
  })

  it('asks the opening round of a stage from the round that came before it', async () => {
    const seeded = await seedStage('solution-exploration', [])

    const line = await nextStageMove({
      epicSlug: EPIC_SLUG,
      workspace: await workspaceOf(seeded),
      ports: portsOf(seeded),
      stageWriting: scriptedStageWriting(),
      thinking: standInThinkingAt(Date.parse('2026-12-04T09:05:00.000Z')),
    })

    expect(line).toBe(`asked solution-exploration of ${EPIC_SLUG} its opening round`)
    const questions = await readGitPrdQuestionsFiles(
      path.join(seeded.artifactsDirectory, EPIC_SLUG),
    )
    expect(questions[0]?.firstAttempt).toBeDefined()
  })

  it('has nothing to write while the person is answering', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [unansweredQuestions()])

    expect(
      await nextStageMove({
        epicSlug: EPIC_SLUG,
        workspace: await workspaceOf(seeded),
        ports: portsOf(seeded),
        stageWriting: scriptedStageWriting(),
        thinking: standInThinkingAt(Date.parse('2026-12-04T09:05:00.000Z')),
      }),
    ).toBeUndefined()
  })
})

describe('nextStageMove with a writer that has nothing left to ask', () => {
  afterEach(() => {
    for (const directory of tempDirectories.splice(0)) {
      rmSync(directory, { recursive: true, force: true })
    }
  })

  it('writes the draft instead of a follow-up round the writer does not ask', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [openedQuestions()])
    const scripted = scriptedStageWriting()
    const askingNothingMore: StageWriting = {
      openingQuestions: scripted.openingQuestions,
      followUpQuestions: async () => [],
      stageDraft: scripted.stageDraft,
    }

    const line = await nextStageMove({
      epicSlug: EPIC_SLUG,
      workspace: await workspaceOf(seeded),
      ports: portsOf(seeded),
      stageWriting: askingNothingMore,
      thinking: ALREADY_THOUGHT_OVER,
    })

    expect(line).toContain(`drafted ${STAGE_DIRECTORY} of ${EPIC_SLUG}`)
  })
})

describe('the draft a stage writes', () => {
  afterEach(() => {
    for (const directory of tempDirectories.splice(0)) {
      rmSync(directory, { recursive: true, force: true })
    }
  })

  it('comments on the prose of the draft the stand-in wrote', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [followedUpQuestions()], 'answers-sent')

    const line = await nextStageMove({
      epicSlug: EPIC_SLUG,
      workspace: await workspaceOf(seeded),
      ports: portsOf(seeded),
      stageWriting: writingDrafting(DRAFT_TO_COMMENT_ON),
      thinking: ALREADY_THOUGHT_OVER,
    })

    expect(line).toBe(`drafted ${STAGE_DIRECTORY} of ${EPIC_SLUG} and proposed a wording`)
    const workspace = await workspaceOf(seeded)
    expect(workspace.threads.map((thread) => thread.anchor.quote)).toStrictEqual([
      PROPOSED_SENTENCE,
    ])
    expect(workspace.threads[0]?.messages.map((message) => message.author)).toStrictEqual(['agent'])
    expect(workspace.agentEdits.map((edit) => edit.kind)).toStrictEqual(['proposed'])
  })

  it('writes the draft the agent handed in with no comment on it', async () => {
    const seeded = await seedStage(STAGE_DIRECTORY, [followedUpQuestions()], 'answers-sent')

    const line = await writeStageMove({
      pending: await pendingStageWorkIn(seeded),
      ports: portsOf(seeded),
      stageWriting: writingDrafting(DRAFT_TO_COMMENT_ON),
    })

    expect(line).toBe(`drafted ${STAGE_DIRECTORY} of ${EPIC_SLUG}`)
    const workspace = await workspaceOf(seeded)
    expect(workspace.documents.find((document) => document.status === 'draft')?.markdown).toBe(
      DRAFT_TO_COMMENT_ON,
    )
    expect(workspace.threads).toStrictEqual([])
    expect(workspace.agentEdits).toStrictEqual([])
  })
})

describe('standInThinkingAt', () => {
  it('says no the first time it is asked and yes once the thinking time has passed', () => {
    expect(standInThinkingAt(0).hasThoughtLongEnough(THINKING_KEY)).toBe(false)
    expect(standInThinkingAt(0).hasThoughtLongEnough(THINKING_KEY)).toBe(false)
    expect(standInThinkingAt(4000).hasThoughtLongEnough(THINKING_KEY)).toBe(true)
  })
})
