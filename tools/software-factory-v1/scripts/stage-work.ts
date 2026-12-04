import path from 'node:path'
import { PlanningProgress } from '@software-factory/planning-domain-model'
import {
  PLANNING_STAGES,
  PlanningQuestionRounds,
  type AgentFirstAttempt,
  type AnsweredPlanningQuestion,
  type PlanningDocumentSnapshot,
  type PlanningDocumentType,
  type PlanningQuestion,
  type PlanningStage,
  type PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import type {
  CreateCommentThread,
  EpicWorkspaceQueryModel,
  RecordAgentEdit,
  WritePlanningDocument,
} from '@software-factory/planning-use-cases'
import { writeGitPrdQuestionsFiles } from '@software-factory/planning-use-cases/node'
import { servedAndCompleted, type AgentRequestCompletion } from './agent-request-completion'
import { openingFirstAttempt, proposalForDraft } from './mock-agent-questions'
import { stageDraftPrompt, stageFollowUpPrompt, stageQuestionPrompt } from './model-stage-writing'
import { approvedArtefactsBefore } from './stage-approved-artefacts'
import { stageHasStageFile, stageInstructionsOf } from './stage-instructions'
import type {
  StageContext,
  StageDraftBriefing,
  StageFollowUpBriefing,
  StageQuestionBriefing,
  StageWriting,
} from './stage-writing'

/**
 * How long the stand-in thinks before it makes a move. Thinking is not free: the real agent takes a
 * while to read your answers and a while to write the draft, and a stand-in that answers in the
 * same frame hides the states the page has for the wait.
 */
const AGENT_THINKING_MS = 4000

const pendingSince = new Map<string, number>()

/**
 * Whether the agent has thought a move over long enough to make it. A stand-in says no the first
 * time it is asked, so the page it serves can show the wait; an agent that thinks outside the run
 * says yes at once, because its own reading is the wait.
 */
export interface StageThinking {
  readonly hasThoughtLongEnough: (thinkingKey: string) => boolean
}

/** @riviere-role main */
export function standInThinkingAt(nowMs: number): StageThinking {
  return { hasThoughtLongEnough: (thinkingKey) => hasThoughtLongEnough(thinkingKey, nowMs) }
}

function hasThoughtLongEnough(thinkingKey: string, nowMs: number): boolean {
  const firstSeen = pendingSince.get(thinkingKey)
  if (firstSeen === undefined) {
    pendingSince.set(thinkingKey, nowMs)
    return false
  }
  if (nowMs - firstSeen < AGENT_THINKING_MS) {
    return false
  }
  pendingSince.delete(thinkingKey)
  return true
}

/** The three moves a stage can wait on the agent to make. */
export type StageMove = 'opening round' | 'follow-up round' | 'draft'

/**
 * What one stage's work needs: where its questions and documents are written, when the run says it
 * is, the instruction the maintainer workflow wrote for it, and the commands that record it.
 */
export interface StageWorkPorts extends AgentRequestCompletion {
  readonly artifactsDirectory: string
  readonly nowIso: string
  readonly stageInstructionsDirectory: string
  readonly writeDocument: Pick<WritePlanningDocument, 'execute'>
  readonly createCommentThread: Pick<CreateCommentThread, 'execute'>
  readonly recordAgentEdit: Pick<RecordAgentEdit, 'execute'>
}

/**
 * One stage of one epic that has work the agent can write now: the document the stage is to
 * produce, the stage before it, and the move the stage is waiting for.
 */
export interface StageUnderWork {
  readonly epicSlug: string
  readonly title: string
  readonly summary: string
  readonly stage: PlanningStage
  readonly docType: PlanningDocumentType
  readonly document: PlanningDocumentSnapshot
  readonly previousDocument: PlanningDocumentSnapshot | undefined
}

/**
 * The whole of one stage's next move, read once: which move it is, the instruction and the approved
 * documents the move is written from, and the rounds it has already sent and had answered. A prompt,
 * a draft and a written round are all read from this, so the agent that answers a stage and the
 * stand-in that stands in for it see the same briefing.
 */
export interface StageWorkPending {
  readonly working: StageUnderWork
  readonly move: StageMove
  readonly context: StageContext
  readonly questions: readonly PlanningQuestion[]
  readonly answeredQuestions: readonly AnsweredPlanningQuestion[]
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
 * The stage of this epic that has work the agent can write now, or nothing when the stage asks
 * nothing or has already written its document. A stage the maintainer workflow writes no stage file
 * for is task creation or planning complete: it asks nothing and produces no document, so it is no
 * work for the agent, whatever it is standing in for.
 */
function stageUnderWorkOf(
  epicSlug: string,
  workspace: EpicWorkspaceQueryModel,
): StageUnderWork | undefined {
  const stage = workspace.epic.stage
  const docType = PlanningProgress.fromSnapshots({
    stage,
    documents: workspace.documents,
    questions: workspace.questions,
  }).documentType()
  if (docType === undefined || !stageHasStageFile(stage)) {
    return undefined
  }
  const document = workspace.documents.find((candidate) => candidate.docType === docType)
  if (document?.status !== 'missing') {
    return undefined
  }
  return {
    epicSlug,
    title: workspace.epic.title,
    summary: workspace.epic.summary,
    stage,
    docType,
    document,
    previousDocument: previousDocumentOf(stage, workspace),
  }
}

function moveOf(stageQuestions: PlanningStageQuestions | undefined): StageMove | undefined {
  if (stageQuestions === undefined) {
    return 'opening round'
  }
  const rounds = PlanningQuestionRounds.fromStageQuestions(stageQuestions)
  if (rounds.beingAsked() !== undefined) {
    return undefined
  }
  return rounds.needsAnotherRound() ? 'follow-up round' : 'draft'
}

function stageContextOf(
  working: StageUnderWork,
  workspace: EpicWorkspaceQueryModel,
  stageInstructionsDirectory: string,
): StageContext {
  const instructions = stageInstructionsOf(working.stage, stageInstructionsDirectory)
  return {
    stage: working.stage,
    objectives: instructions?.objectives,
    approvalChecks: instructions?.approvalChecks,
    approvedArtefacts: approvedArtefactsBefore({
      stage: working.stage,
      stageRail: workspace.stageRail,
      documents: workspace.documents,
    }),
    epicTitle: working.title,
    epicSummary: working.summary,
  }
}

function isAnswered(question: PlanningQuestion): question is AnsweredPlanningQuestion {
  return question.answer !== undefined && question.answeredAt !== undefined
}

/**
 * The move a stage waits on the agent for, or nothing while the stage waits on the person: a stage
 * whose last round is still being answered has no work the agent could do.
 * @riviere-role main
 */
export function pendingStageWorkOf(input: {
  readonly epicSlug: string
  readonly workspace: EpicWorkspaceQueryModel
  readonly stageInstructionsDirectory: string
}): StageWorkPending | undefined {
  const working = stageUnderWorkOf(input.epicSlug, input.workspace)
  if (working === undefined) {
    return undefined
  }
  const stageQuestions = input.workspace.questions.find(
    (candidate) => candidate.stage === working.stage,
  )
  const move = moveOf(stageQuestions)
  if (move === undefined) {
    return undefined
  }
  const questions = stageQuestions?.questions ?? []
  return {
    working,
    move,
    context: stageContextOf(working, input.workspace, input.stageInstructionsDirectory),
    questions,
    answeredQuestions: questions.filter(isAnswered),
  }
}

/**
 * The block a stage opens with, made from the document the stage before it wrote. Only the opening
 * round has one, because a first attempt is what the agent made of the work before it asked
 * anything.
 */
function stageQuestionBriefingOf(pending: StageWorkPending): StageQuestionBriefing {
  return {
    ...pending.context,
    firstAttempt: openingFirstAttempt({
      stage: pending.working.stage,
      previousMarkdown: writtenMarkdownOf(pending.working.previousDocument),
    }),
  }
}

function answersBriefingOf(pending: StageWorkPending): StageDraftBriefing {
  return { ...pending.context, answeredQuestions: pending.answeredQuestions }
}

function followUpBriefingOf(pending: StageWorkPending): StageFollowUpBriefing {
  return answersBriefingOf(pending)
}

/**
 * The prompt the stage's next move is written from. The agent that answers a stage outside the run is
 * handed the words the model inside the run is asked, so an answer written by hand is the answer the
 * run would have written itself.
 * @riviere-role main
 */
export function stageWorkPromptOf(pending: StageWorkPending): string {
  switch (pending.move) {
    case 'opening round':
      return stageQuestionPrompt(stageQuestionBriefingOf(pending))
    case 'follow-up round':
      return stageFollowUpPrompt(followUpBriefingOf(pending))
    case 'draft':
      return stageDraftPrompt(answersBriefingOf(pending))
  }
}

function stageMovedRequestOf(working: StageUnderWork): {
  readonly epicSlug: string
  readonly job: 'stage-moved'
  readonly stage: PlanningStage
} {
  return { epicSlug: working.epicSlug, job: 'stage-moved', stage: working.stage }
}

function answersSentRequestOf(working: StageUnderWork): {
  readonly epicSlug: string
  readonly job: 'answers-sent'
  readonly stage: PlanningStage
} {
  return { epicSlug: working.epicSlug, job: 'answers-sent', stage: working.stage }
}

async function writeQuestionsFile(input: {
  readonly pending: StageWorkPending
  readonly ports: StageWorkPorts
  readonly firstAttempt: AgentFirstAttempt | undefined
  readonly questions: readonly PlanningQuestion[]
}): Promise<void> {
  const { epicSlug, stage } = input.pending.working
  await writeGitPrdQuestionsFiles(path.join(input.ports.artifactsDirectory, epicSlug), [
    {
      epicSlug,
      stage,
      updatedAt: input.ports.nowIso,
      ...(input.firstAttempt === undefined ? {} : { firstAttempt: input.firstAttempt }),
      questions: input.questions,
    },
  ])
}

/**
 * The stage's opening round, asked and written down. The questions are the agent's own reading of
 * the work before it, so the file the page reads holds the first attempt beside them.
 * @riviere-role main
 */
export async function writeOpeningRound(input: {
  readonly pending: StageWorkPending
  readonly ports: StageWorkPorts
  readonly stageWriting: StageWriting
}): Promise<string> {
  const briefing = stageQuestionBriefingOf(input.pending)
  const questions = await input.stageWriting.openingQuestions(briefing)
  await writeQuestionsFile({
    pending: input.pending,
    ports: input.ports,
    firstAttempt: briefing.firstAttempt,
    questions,
  })
  return servedAndCompleted(
    input.ports,
    stageMovedRequestOf(input.pending.working),
    `asked ${input.pending.working.stage} of ${input.pending.working.epicSlug} its opening round`,
  )
}

/**
 * The stage's follow-up round, written beside the round it follows. The questions it was given are
 * carried through the file as they were sent, so a reader sees both rounds in the order they were
 * asked.
 * @riviere-role main
 */
export async function writeFollowUpRound(input: {
  readonly pending: StageWorkPending
  readonly ports: StageWorkPorts
  readonly followUps: readonly PlanningQuestion[]
}): Promise<string> {
  await writeQuestionsFile({
    pending: input.pending,
    ports: input.ports,
    firstAttempt: undefined,
    questions: [...input.pending.questions, ...input.followUps],
  })
  return servedAndCompleted(
    input.ports,
    stageMovedRequestOf(input.pending.working),
    `asked ${input.pending.working.stage} of ${input.pending.working.epicSlug} a second round`,
  )
}

/**
 * The stage's draft, and the one comment the agent had to make about it. The draft is written as the
 * stage's document in draft, and a passage that can be said in two shorter sentences gets a comment
 * on the margin and an agent edit that names it, so the person can take either wording.
 * @riviere-role main
 */
export async function writeStageDraft(input: {
  readonly pending: StageWorkPending
  readonly ports: StageWorkPorts
  readonly stageWriting: StageWriting
}): Promise<string> {
  const { epicSlug, docType, document } = input.pending.working
  const markdown = await input.stageWriting.stageDraft(answersBriefingOf(input.pending))
  await input.ports.writeDocument.execute({
    epicSlug,
    docType,
    markdown,
    expectedRevision: document.revision,
    status: 'draft',
    nowIso: input.ports.nowIso,
  })
  const answersSentRequest = answersSentRequestOf(input.pending.working)
  const proposal = proposalForDraft({ questions: input.pending.questions, markdown })
  if (proposal === undefined) {
    return servedAndCompleted(input.ports, answersSentRequest, `drafted ${docType} of ${epicSlug}`)
  }
  const { thread } = await input.ports.createCommentThread.execute({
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
    nowIso: input.ports.nowIso,
  })
  await input.ports.recordAgentEdit.execute({
    epicSlug,
    docType,
    kind: 'proposed',
    summary: `Proposed two other wordings for “${proposal.quote}” in comment ${thread.id}.`,
    threadId: thread.id,
    nowIso: input.ports.nowIso,
  })
  return servedAndCompleted(
    input.ports,
    answersSentRequest,
    `drafted ${docType} of ${epicSlug} and proposed a wording`,
  )
}

/**
 * The stage's next move made, whatever it is. The write is the same three steps the stand-in takes,
 * so an answer read from an agent CLI lands in the run exactly as an answer the stand-in wrote
 * itself would.
 * @riviere-role main
 */
export async function writeStageMove(input: {
  readonly pending: StageWorkPending
  readonly ports: StageWorkPorts
  readonly stageWriting: StageWriting
}): Promise<string> {
  switch (input.pending.move) {
    case 'opening round':
      return writeOpeningRound(input)
    case 'follow-up round':
      return writeFollowUpRound({
        pending: input.pending,
        ports: input.ports,
        followUps: await input.stageWriting.followUpQuestions(followUpBriefingOf(input.pending)),
      })
    case 'draft':
      return writeStageDraft(input)
  }
}

function followUpThinkingKeyOf(working: StageUnderWork): string {
  return `${working.epicSlug}:${working.stage}:follow-up`
}

function draftThinkingKeyOf(working: StageUnderWork): string {
  return `${working.epicSlug}:${working.stage}:draft`
}

/**
 * Everything one pass of the agent needs to make a stage's next move: the epic it works on, the
 * commands that record the move, who writes the stage, and how long the writer thinks it over.
 */
export interface NextStageMoveInput {
  readonly epicSlug: string
  readonly workspace: EpicWorkspaceQueryModel
  readonly ports: StageWorkPorts
  readonly stageWriting: StageWriting
  readonly thinking: StageThinking
}

async function followUpRoundOrDraft(
  input: NextStageMoveInput,
  pending: StageWorkPending,
): Promise<string | undefined> {
  if (!input.thinking.hasThoughtLongEnough(followUpThinkingKeyOf(pending.working))) {
    return undefined
  }
  const followUps = await input.stageWriting.followUpQuestions(followUpBriefingOf(pending))
  if (followUps.length === 0) {
    return draftMoveOf(input, pending)
  }
  return writeFollowUpRound({ pending, ports: input.ports, followUps })
}

async function draftMoveOf(
  input: NextStageMoveInput,
  pending: StageWorkPending,
): Promise<string | undefined> {
  if (!input.thinking.hasThoughtLongEnough(draftThinkingKeyOf(pending.working))) {
    return undefined
  }
  return writeStageDraft({ pending, ports: input.ports, stageWriting: input.stageWriting })
}

/**
 * The stage's next move, made when the agent has thought it over. A stand-in thinks a move over for
 * a moment first, and a stage whose rounds the person is still answering has nothing to do, so the
 * move is undefined whenever the agent has nothing to write yet.
 * @riviere-role main
 */
export async function nextStageMove(input: NextStageMoveInput): Promise<string | undefined> {
  const pending = pendingStageWorkOf({
    epicSlug: input.epicSlug,
    workspace: input.workspace,
    stageInstructionsDirectory: input.ports.stageInstructionsDirectory,
  })
  if (pending === undefined) {
    return undefined
  }
  if (pending.move === 'opening round') {
    return writeOpeningRound({ pending, ports: input.ports, stageWriting: input.stageWriting })
  }
  if (pending.move === 'follow-up round') {
    return followUpRoundOrDraft(input, pending)
  }
  return draftMoveOf(input, pending)
}
