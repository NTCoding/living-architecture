import path from 'node:path'
import { PlanningProgress } from '@software-factory/planning-domain-model'
import {
  PLANNING_STAGES,
  PlanningQuestionRounds,
  type PlanningDocumentSnapshot,
  type PlanningDocumentType,
  type PlanningQuestion,
  type PlanningStage,
  type PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import {
  CreateCommentThread,
  EpicListLoader,
  EpicRepository,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  ListEpics,
  RecordAgentEdit,
  WritePlanningDocument,
  type EpicWorkspaceQueryModel,
} from '@software-factory/planning-use-cases'
import {
  GitFilesystemPlanningStorageClient,
  writeGitPrdQuestionsFiles,
} from '@software-factory/planning-use-cases/node'
import { stageQuestionScript, type StageQuestionScript } from './mock-agent-question-scripts'
import {
  draftMarkdown,
  followUpQuestions,
  openingFirstAttempt,
  proposalForDraft,
} from './mock-agent-questions'
import { SANDBOX_ARTIFACTS_DIRECTORY } from './seed-sandbox'

const POLL_INTERVAL_MS = 600
// Thinking is not free: the real agent takes a while to read your answers and a while to write the
// draft, and a mock that answers in the same frame hides the states the page has for the wait.
const AGENT_THINKING_MS = 4000

const pendingSince = new Map<string, number>()

function hasThoughtLongEnough(key: string, nowMs: number): boolean {
  const firstSeen = pendingSince.get(key)
  if (firstSeen === undefined) {
    pendingSince.set(key, nowMs)
    return false
  }
  if (nowMs - firstSeen < AGENT_THINKING_MS) {
    return false
  }
  pendingSince.delete(key)
  return true
}

interface MockAgentDependencies {
  readonly artifactsDirectory: string
  readonly nowIso: string
  readonly writeDocument: WritePlanningDocument
  readonly getEpicWorkspace: GetEpicWorkspace
  readonly createCommentThread: CreateCommentThread
  readonly recordAgentEdit: RecordAgentEdit
}

type StageThatAsks = Extract<StageQuestionScript, { readonly asks: true }>

interface StageUnderWork {
  readonly epicSlug: string
  readonly title: string
  readonly stage: PlanningStage
  readonly script: StageThatAsks
  readonly docType: PlanningDocumentType
  readonly document: PlanningDocumentSnapshot
  readonly previousDocument: PlanningDocumentSnapshot | undefined
  readonly stageQuestions: PlanningStageQuestions | undefined
  readonly deps: MockAgentDependencies
}

function previousDocumentOf(
  stage: PlanningStage,
  workspace: EpicWorkspaceQueryModel,
): PlanningDocumentSnapshot | undefined {
  const previousStage = PLANNING_STAGES[PLANNING_STAGES.indexOf(stage) - 1]
  const previousRow = workspace.stageRail.find((row) => row.stage === previousStage)
  return workspace.documents.find((document) => document.docType === previousRow?.documentType)
}

function writtenMarkdownOf(document: PlanningDocumentSnapshot | undefined): string | undefined {
  return document === undefined || document.status === 'missing' ? undefined : document.markdown
}

async function askOpeningRound(working: StageUnderWork): Promise<string> {
  const { epicSlug, stage, script, previousDocument, deps } = working
  const firstAttempt = openingFirstAttempt({
    stage,
    previousMarkdown: writtenMarkdownOf(previousDocument),
  })
  await writeGitPrdQuestionsFiles(path.join(deps.artifactsDirectory, epicSlug), [
    {
      epicSlug,
      stage,
      updatedAt: deps.nowIso,
      ...(firstAttempt === undefined ? {} : { firstAttempt }),
      questions: script.opening,
    },
  ])
  return `asked ${stage} of ${epicSlug} its opening round`
}

async function writeDraft(
  working: StageUnderWork,
  questions: readonly PlanningQuestion[],
): Promise<string> {
  const { epicSlug, title, stage, docType, document, deps } = working
  const markdown = draftMarkdown({ stage, title, questions })
  await deps.writeDocument.execute({
    epicSlug,
    docType,
    markdown,
    expectedRevision: document.revision,
    status: 'draft',
    nowIso: deps.nowIso,
  })
  const proposal = proposalForDraft({ questions, markdown })
  if (proposal === undefined) {
    return `drafted ${docType} of ${epicSlug}`
  }
  const { thread } = await deps.createCommentThread.execute({
    epicSlug,
    docType,
    author: 'agent',
    anchor: {
      quote: proposal.quote,
      prefix: '',
      suffix: '',
      headingPath: proposal.heading,
    },
    body: proposal.body,
    nowIso: deps.nowIso,
  })
  await deps.recordAgentEdit.execute({
    epicSlug,
    docType,
    kind: 'proposed',
    summary: `Proposed two other wordings for “${proposal.quote}” in comment ${thread.id}.`,
    threadId: thread.id,
    nowIso: deps.nowIso,
  })
  return `drafted ${docType} of ${epicSlug} and proposed a wording`
}

async function stageUnderWork(
  epicSlug: string,
  deps: MockAgentDependencies,
): Promise<StageUnderWork | undefined> {
  const workspace = await deps.getEpicWorkspace.execute({ epicSlug })
  const stage = workspace.epic.stage
  const script = stageQuestionScript(stage)
  const docType = PlanningProgress.fromSnapshots({
    stage,
    documents: workspace.documents,
    questions: workspace.questions,
  }).documentType()
  if (docType === undefined || !script.asks) {
    return undefined
  }
  const document = workspace.documents.find((candidate) => candidate.docType === docType)
  if (document?.status !== 'missing') {
    return undefined
  }
  const stageQuestions = workspace.questions.find((candidate) => candidate.stage === stage)
  return {
    epicSlug,
    title: workspace.epic.title,
    stage,
    script,
    docType,
    document,
    previousDocument: previousDocumentOf(stage, workspace),
    stageQuestions,
    deps,
  }
}

async function nextMoveFor(
  epicSlug: string,
  deps: MockAgentDependencies,
): Promise<string | undefined> {
  const working = await stageUnderWork(epicSlug, deps)
  if (working === undefined) {
    return undefined
  }
  const { stage, stageQuestions } = working
  if (stageQuestions === undefined) {
    return askOpeningRound(working)
  }
  const nowMs = Date.parse(deps.nowIso)

  const rounds = PlanningQuestionRounds.fromStageQuestions(stageQuestions)
  if (rounds.beingAsked() !== undefined) {
    return undefined
  }

  const followUps = rounds.needsAnotherRound()
    ? followUpQuestions({ stage, questions: stageQuestions.questions })
    : []
  if (followUps.length > 0) {
    if (!hasThoughtLongEnough(`${epicSlug}:${stage}:follow-up`, nowMs)) {
      return undefined
    }
    await writeGitPrdQuestionsFiles(path.join(deps.artifactsDirectory, epicSlug), [
      {
        epicSlug,
        stage,
        updatedAt: deps.nowIso,
        questions: [...stageQuestions.questions, ...followUps],
      },
    ])
    return `asked ${stage} of ${epicSlug} a second round`
  }

  if (!hasThoughtLongEnough(`${epicSlug}:${stage}:draft`, nowMs)) {
    return undefined
  }
  return writeDraft(working, stageQuestions.questions)
}

/**
 * One pass of the mock agent. The sandbox has no agent of its own, so this stands in for it the
 * way the fixture issue tracker stands in for GitHub: it asks the stage's opening round as the
 * stage opens, follows it up with a round read from your answers, and then writes the draft and the
 * one comment it had to make.
 */
export async function runMockAgentOnce(input: {
  readonly artifactsDirectory: string
  readonly nowIso: string
}): Promise<readonly string[]> {
  const storage = new GitFilesystemPlanningStorageClient({
    artifactsDirectory: input.artifactsDirectory,
  })
  const epics = new EpicRepository(storage)
  const deps: MockAgentDependencies = {
    artifactsDirectory: input.artifactsDirectory,
    nowIso: input.nowIso,
    writeDocument: new WritePlanningDocument(epics),
    getEpicWorkspace: new GetEpicWorkspace(new EpicWorkspaceLoader(storage)),
    createCommentThread: new CreateCommentThread(epics),
    recordAgentEdit: new RecordAgentEdit(epics),
  }
  const activeEpics = await new ListEpics(new EpicListLoader(storage)).execute({
    archiveState: 'active',
  })
  const moves = await Promise.all(activeEpics.epics.map((epic) => nextMoveFor(epic.slug, deps)))
  return moves.filter((move): move is string => move !== undefined)
}

export function startMockAgent(artifactsDirectory: string): void {
  const tick = (): void => {
    void runMockAgentOnce({ artifactsDirectory, nowIso: new Date().toISOString() })
      .then((moves) => moves.forEach((move) => console.log(`[mock agent] ${move}`)))
      .catch((error: unknown) => console.error('[mock agent] failed', error))
      .finally(() => {
        setTimeout(tick, POLL_INTERVAL_MS)
      })
  }
  tick()
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startMockAgent(path.resolve(process.cwd(), SANDBOX_ARTIFACTS_DIRECTORY))
  console.log('[mock agent] watching', SANDBOX_ARTIFACTS_DIRECTORY)
}
