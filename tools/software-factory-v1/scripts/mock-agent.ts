import path from 'node:path'
import { parseDeliveryMilestones } from '@software-factory/issue-tracking-domain-model'
import type { TrackedTicket } from '@software-factory/issue-tracking-published-language'
import {
  readIssueFixturesFile,
  writeIssueFixturesFile,
} from '@software-factory/issue-tracking-use-cases/node'
import { PlanningProgress } from '@software-factory/planning-domain-model'
import {
  PLANNING_STAGES,
  PlanningQuestionRounds,
  type AnsweredPlanningQuestion,
  type PlanningDocumentSnapshot,
  type PlanningDocumentType,
  type PlanningQuestion,
  type PlanningStage,
  type PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import {
  CompleteAgentRequest,
  CreateCommentThread,
  EpicListLoader,
  EpicRepository,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  LinkEpicGithubIssues,
  ListEpics,
  RecordAgentEdit,
  WritePlanningDocument,
  type EpicWorkspaceQueryModel,
} from '@software-factory/planning-use-cases'
import {
  GitFilesystemPlanningStorageClient,
  writeGitPrdQuestionsFiles,
} from '@software-factory/planning-use-cases/node'
import { stageQuestionScript } from './mock-agent-question-scripts'
import { openingFirstAttempt, proposalForDraft } from './mock-agent-questions'
import { STAGE_INSTRUCTIONS_DIRECTORY, stageInstructionsOf } from './stage-instructions'
import { approvedArtefactsBefore } from './stage-approved-artefacts'
import { stageWritingFromEnvironment } from './stage-writings'
import type { StageContext, StageWriting } from './stage-writing'
import { SANDBOX_ARTIFACTS_DIRECTORY, SANDBOX_ISSUES_PATH } from './seed-sandbox'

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
  readonly issuesFilePath: string | undefined
  readonly nowIso: string
  readonly writeDocument: WritePlanningDocument
  readonly getEpicWorkspace: GetEpicWorkspace
  readonly createCommentThread: CreateCommentThread
  readonly recordAgentEdit: RecordAgentEdit
  readonly completeAgentRequest: CompleteAgentRequest
  readonly linkGithubIssues: LinkEpicGithubIssues
  readonly stageWriting: StageWriting
  readonly stageInstructionsDirectory: string
}

interface StageUnderWork {
  readonly epicSlug: string
  readonly title: string
  readonly summary: string
  readonly stage: PlanningStage
  readonly docType: PlanningDocumentType
  readonly document: PlanningDocumentSnapshot
  readonly previousDocument: PlanningDocumentSnapshot | undefined
  readonly stageQuestions: PlanningStageQuestions | undefined
  readonly workspace: EpicWorkspaceQueryModel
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

/**
 * What the agent knows about the stage before a round is written: the stage, its instruction, the
 * documents approved before it and the epic as the person wrote it.
 */
function questionContextOf(working: StageUnderWork): StageContext {
  const instructions = stageInstructionsOf(working.stage, working.deps.stageInstructionsDirectory)
  return {
    stage: working.stage,
    objectives: instructions?.objectives,
    approvalChecks: instructions?.approvalChecks,
    approvedArtefacts: approvedArtefactsBefore({
      stage: working.stage,
      stageRail: working.workspace.stageRail,
      documents: working.workspace.documents,
    }),
    epicTitle: working.title,
    epicSummary: working.summary,
  }
}

function isAnswered(question: PlanningQuestion): question is AnsweredPlanningQuestion {
  return question.answer !== undefined && question.answeredAt !== undefined
}

async function askOpeningRound(working: StageUnderWork): Promise<string> {
  const { epicSlug, stage, previousDocument, deps } = working
  const firstAttempt = openingFirstAttempt({
    stage,
    previousMarkdown: writtenMarkdownOf(previousDocument),
  })
  const questions = await deps.stageWriting.openingQuestions({
    ...questionContextOf(working),
    firstAttempt,
  })
  await writeGitPrdQuestionsFiles(path.join(deps.artifactsDirectory, epicSlug), [
    {
      epicSlug,
      stage,
      updatedAt: deps.nowIso,
      ...(firstAttempt === undefined ? {} : { firstAttempt }),
      questions,
    },
  ])
  return `asked ${stage} of ${epicSlug} its opening round`
}

/**
 * What the stage's draft says. The stage writes its draft through StageWriting from its own
 * objectives, approved artefacts and the answers sent to it.
 */
async function draftMarkdownOf(
  working: StageUnderWork,
  questions: readonly PlanningQuestion[],
): Promise<string> {
  return working.deps.stageWriting.stageDraft({
    ...questionContextOf(working),
    answeredQuestions: questions.filter(isAnswered),
  })
}

async function writeDraft(
  working: StageUnderWork,
  questions: readonly PlanningQuestion[],
): Promise<string> {
  const { epicSlug, docType, document, deps } = working
  const markdown = await draftMarkdownOf(working, questions)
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
  workspace: EpicWorkspaceQueryModel,
  deps: MockAgentDependencies,
): Promise<StageUnderWork | undefined> {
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
    summary: workspace.epic.summary,
    stage,
    docType,
    document,
    previousDocument: previousDocumentOf(stage, workspace),
    stageQuestions,
    workspace,
    deps,
  }
}

async function acknowledgeNotifiedRequests(
  epicSlug: string,
  workspace: EpicWorkspaceQueryModel,
  deps: MockAgentDependencies,
  nowMs: number,
): Promise<string | undefined> {
  const notified = workspace.agentRequests.find((request) => request.job === 'agent-notified')
  if (notified === undefined) {
    return undefined
  }
  if (!hasThoughtLongEnough(`${epicSlug}:${notified.stage}:agent-notified`, nowMs)) {
    return undefined
  }
  await deps.completeAgentRequest.execute({
    epicSlug,
    job: 'agent-notified',
    stage: notified.stage,
  })
  return `reviewed edits for ${notified.stage} of ${epicSlug}`
}

function appendTicketNumbersToDeliveryMarkdown(
  markdown: string,
  linksByDeliverableCode: ReadonlyMap<string, number>,
): string {
  return markdown
    .split('\n')
    .map((line) => {
      const trimmed = line.trim()
      if (!trimmed.startsWith('#### ')) {
        return line
      }
      for (const [code, issueNumber] of linksByDeliverableCode.entries()) {
        if (trimmed.startsWith(`#### ${code}:`) && !trimmed.includes(`(#${String(issueNumber)})`)) {
          return `${line} (#${String(issueNumber)})`
        }
      }
      return line
    })
    .join('\n')
}

async function createIssuesForCompletedPlanning(
  epicSlug: string,
  workspace: EpicWorkspaceQueryModel,
  deps: MockAgentDependencies,
): Promise<string | undefined> {
  if (workspace.epic.stage !== 'planning-complete' || deps.issuesFilePath === undefined) {
    return undefined
  }
  const delivery = workspace.documents.find((doc) => doc.docType === 'delivery')
  if (delivery === undefined || delivery.status === 'missing') {
    return undefined
  }
  const milestones = parseDeliveryMilestones({
    deliveryMarkdown: delivery.markdown,
    tickets: [],
    changeRequests: [],
  })
  const unlinked = milestones.flatMap((milestone) =>
    milestone.deliverables
      .filter((deliverable) => deliverable.ticketNumber === undefined)
      .map((deliverable) => ({ milestone, deliverable })),
  )
  if (unlinked.length === 0) {
    return undefined
  }
  const seed = readIssueFixturesFile(deps.issuesFilePath)
  const highestExisting = Math.max(
    0,
    ...seed.tickets.map((ticket) => ticket.number),
    ...workspace.epic.githubIssueNumbers,
  )
  const milestoneTitle = workspace.epic.githubMilestone ?? epicSlug
  const linksByCode = new Map<string, number>()
  const createdTickets: TrackedTicket[] = unlinked.map(({ milestone, deliverable }, index) => {
    const number = highestExisting + index + 1
    linksByCode.set(deliverable.code, number)
    return {
      number,
      title: `${deliverable.code}: ${deliverable.title}`,
      state: 'open',
      url: `https://github.com/living-architecture/living-architecture/issues/${String(number)}`,
      milestoneTitle,
      labels: ['factory', milestone.code.toLowerCase()],
      updatedAt: deps.nowIso,
    }
  })

  writeIssueFixturesFile(deps.issuesFilePath, {
    tickets: [...seed.tickets, ...createdTickets],
    changeRequests: seed.changeRequests,
  })

  const updatedMarkdown = appendTicketNumbersToDeliveryMarkdown(delivery.markdown, linksByCode)
  await deps.writeDocument.execute({
    epicSlug,
    docType: 'delivery',
    markdown: updatedMarkdown,
    expectedRevision: delivery.revision,
    status: delivery.status,
    nowIso: deps.nowIso,
  })

  const allIssueNumbers = Array.from(
    new Set([...workspace.epic.githubIssueNumbers, ...createdTickets.map((ticket) => ticket.number)]),
  ).sort((left, right) => left - right)
  await deps.linkGithubIssues.execute({
    epicSlug,
    githubMilestone: milestoneTitle,
    githubIssueNumbers: allIssueNumbers,
    nowIso: deps.nowIso,
  })
  return `created ${String(createdTickets.length)} issues for ${epicSlug}`
}

async function nextMoveFor(
  epicSlug: string,
  deps: MockAgentDependencies,
): Promise<string | undefined> {
  const workspace = await deps.getEpicWorkspace.execute({ epicSlug })
  const nowMs = Date.parse(deps.nowIso)
  const acknowledged = await acknowledgeNotifiedRequests(epicSlug, workspace, deps, nowMs)
  if (acknowledged !== undefined) {
    return acknowledged
  }
  const createdIssues = await createIssuesForCompletedPlanning(epicSlug, workspace, deps)
  if (createdIssues !== undefined) {
    return createdIssues
  }
  const working = await stageUnderWork(epicSlug, workspace, deps)
  if (working === undefined) {
    return undefined
  }
  const { stage, stageQuestions } = working
  if (stageQuestions === undefined) {
    return askOpeningRound(working)
  }

  const rounds = PlanningQuestionRounds.fromStageQuestions(stageQuestions)
  if (rounds.beingAsked() !== undefined) {
    return undefined
  }

  if (rounds.needsAnotherRound()) {
    if (!hasThoughtLongEnough(`${epicSlug}:${stage}:follow-up`, nowMs)) {
      return undefined
    }
    const followUps = await deps.stageWriting.followUpQuestions({
      ...questionContextOf(working),
      answeredQuestions: stageQuestions.questions.filter(isAnswered),
    })
    if (followUps.length > 0) {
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
  readonly issuesFilePath?: string | undefined
  readonly nowIso: string
  readonly stageWriting: StageWriting
}): Promise<readonly string[]> {
  const storage = new GitFilesystemPlanningStorageClient({
    artifactsDirectory: input.artifactsDirectory,
  })
  const epics = new EpicRepository(storage)
  const deps: MockAgentDependencies = {
    artifactsDirectory: input.artifactsDirectory,
    issuesFilePath: input.issuesFilePath,
    nowIso: input.nowIso,
    writeDocument: new WritePlanningDocument(epics),
    getEpicWorkspace: new GetEpicWorkspace(new EpicWorkspaceLoader(storage)),
    createCommentThread: new CreateCommentThread(epics),
    recordAgentEdit: new RecordAgentEdit(epics),
    completeAgentRequest: new CompleteAgentRequest(epics),
    linkGithubIssues: new LinkEpicGithubIssues(epics),
    stageWriting: input.stageWriting,
    stageInstructionsDirectory: STAGE_INSTRUCTIONS_DIRECTORY,
  }
  const activeEpics = await new ListEpics(new EpicListLoader(storage)).execute({
    archiveState: 'active',
  })
  const moves = await Promise.all(activeEpics.epics.map((epic) => nextMoveFor(epic.slug, deps)))
  return moves.filter((move): move is string => move !== undefined)
}

export function startMockAgent(artifactsDirectory: string, issuesFilePath?: string): void {
  const stageWriting = stageWritingFromEnvironment()
  const tick = (): void => {
    void runMockAgentOnce({
      artifactsDirectory,
      issuesFilePath,
      nowIso: new Date().toISOString(),
      stageWriting,
    })
      .then((moves) => moves.forEach((move) => console.log(`[mock agent] ${move}`)))
      .catch((error: unknown) => console.error('[mock agent] failed', error))
      .finally(() => {
        setTimeout(tick, POLL_INTERVAL_MS)
      })
  }
  tick()
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startMockAgent(
    path.resolve(process.cwd(), SANDBOX_ARTIFACTS_DIRECTORY),
    path.resolve(process.cwd(), SANDBOX_ISSUES_PATH),
  )
  console.log('[mock agent] watching', SANDBOX_ARTIFACTS_DIRECTORY)
}
