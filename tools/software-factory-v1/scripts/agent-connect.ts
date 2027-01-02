import { existsSync, rmSync } from 'node:fs'
import path from 'node:path'
import { GitHubCliUnavailableError } from '@software-factory/issue-tracking-use-cases'
import { DocumentRevisionConflictError } from '@software-factory/planning-domain-model'
import {
  AnswerCommentRound,
  CreateCommentThread,
  EpicRepository,
  EpicRevisionConflictError,
  PublishPlanningStageQuestions,
  RecordAgentEdit,
  RecordDeliverableIssue,
  WritePlanningDocument,
} from '@software-factory/planning-use-cases'
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
import {
  AgentAnswerIsOutdated,
  jsonAnswerIn,
  stageAnsweringIn,
  StageDraftAnsweredAsJson,
  UnreadableAgentAnswer,
} from './agent-answer'
import { agentOptionsOf, UnreadableAgentOption, type AgentOptions } from './agent-options'
import { agentPresenceBeaconIn, type AgentPresenceBeacon } from './agent-presence-beacon'
import { answerFileLineOf, answerPathOf, workPromptOf, worksIn, type AgentWork } from './agent-work'
import {
  isCommentReplyRefusal,
  writeCommentReplies,
  type CommentRoundCommands,
} from './comment-replies'
import { UnacceptableDeliverableIssue } from './issue-acceptance'
import { gitHubCliOf } from './issue-tracker-cli'
import { writeIssue, type IssueWorkCommands } from './issue-work'
import {
  modelStageWriting,
  StageFollowUpCountNotTwo,
  StageQuestionCountNotFour,
  UnreadableStageQuestionAnswer,
} from './model-stage-writing'
import { printedPromptsIn, type PrintedPrompts } from './printed-prompts'
import {
  repositoryPathsUnder,
  StageAcceptanceLineIsFirstPerson,
  StageDeliverableCodeIsRepeated,
  StageDeliveryPlanIsTheAnswers,
  StageDraftCitesMissingPath,
  StageDraftIsTheAnswers,
  UnreadableStageDeliveryPlan,
  UnreadableStageDraft,
} from './stage-draft-acceptance'
import { UnreadableQuestionDocument } from './question-documents'
import { STAGE_INSTRUCTIONS_DIRECTORY } from './stage-instructions'
import { writeStageMove, type StageWorkCommands } from './stage-work'
import type { StageWriting } from './stage-writing'

const PLANNING_ARTIFACTS_DIRECTORY = path.join(
  'tools',
  'software-factory-v1',
  'artifacts',
  'planning',
  'PRDs',
)
const CHECK_INTERVAL_MS = 1000

const WRITTEN_ANSWER_REFUSALS = [
  AgentAnswerIsOutdated,
  GitHubCliUnavailableError,
  StageAcceptanceLineIsFirstPerson,
  StageDeliverableCodeIsRepeated,
  StageDeliveryPlanIsTheAnswers,
  StageDraftAnsweredAsJson,
  StageDraftCitesMissingPath,
  StageDraftIsTheAnswers,
  StageFollowUpCountNotTwo,
  StageQuestionCountNotFour,
  UnacceptableDeliverableIssue,
  UnreadableAgentAnswer,
  UnreadableStageDeliveryPlan,
  UnreadableStageDraft,
  UnreadableQuestionDocument,
  UnreadableStageQuestionAnswer,
]

const REFUSALS = [UnreadableAgentOption, ...WRITTEN_ANSWER_REFUSALS]

/**
 * A refusal the bridge models is a sentence the person can act on, so it is printed alone and reads as
 * an answer rather than as a crash. Anything else is a failure nobody expected, and its stack is the
 * whole of what can be said about it.
 * @riviere-role main
 */
export function isRefusal(error: unknown): error is Error {
  return REFUSALS.some((refusal) => error instanceof refusal)
}

/** @riviere-role main */
export interface AgentConnectPass {
  readonly lines: readonly string[]
  readonly exitCode: number
}

/**
 * How the bridge passes the time between two looks at the planning directory. The run waits a second,
 * and a spec hands in its own so no test sleeps for a second.
 * @riviere-role main
 */
export interface AgentConnectWait {
  readonly untilNextLook: () => Promise<void>
}

/** @riviere-role main */
export function waitOfInterval(pauseMs: number): AgentConnectWait {
  return {
    untilNextLook: () =>
      new Promise<void>((done) => {
        setTimeout(done, pauseMs)
      }),
  }
}

/** @riviere-role main */
export interface AgentConnectInput {
  readonly argv: readonly string[]
  readonly environment: Readonly<Record<string, string | undefined>>
  readonly presence: AgentPresenceBeacon
  readonly prompts: PrintedPrompts
  readonly wait?: AgentConnectWait
}

/** What one run of the bridge works with: its options, and the prompts that the agent has read. */
interface BridgeRun {
  readonly options: AgentOptions
  readonly prompts: PrintedPrompts
}

/** The work the epic holds the answer file for, and the file itself. */
interface AwaitingAnswer {
  readonly work: AgentWork
  readonly answerPath: string
}

function planningEpicsIn(artifactsDirectory: string): EpicRepository {
  return new EpicRepository(new GitFilesystemPlanningStorageClient({ artifactsDirectory }))
}

function stageWorkCommandsOf(artifactsDirectory: string): StageWorkCommands {
  const epics = planningEpicsIn(artifactsDirectory)
  return {
    nowIso: new Date().toISOString(),
    publishQuestions: new PublishPlanningStageQuestions(epics),
    stageInstructionsDirectory: STAGE_INSTRUCTIONS_DIRECTORY,
    writeDocument: new WritePlanningDocument(epics),
    createCommentThread: new CreateCommentThread(epics),
    recordAgentEdit: new RecordAgentEdit(epics),
  }
}

function commentRoundCommandsOf(artifactsDirectory: string): CommentRoundCommands {
  const epics = planningEpicsIn(artifactsDirectory)
  return {
    nowIso: new Date().toISOString(),
    answerCommentRound: new AnswerCommentRound(epics),
  }
}

function issueWorkCommandsOf(options: AgentOptions): IssueWorkCommands {
  const epics = planningEpicsIn(options.artifactsDirectory)
  return {
    nowIso: new Date().toISOString(),
    gitHub: gitHubCliOf(options.issuesFilePath),
    recordDeliverableIssue: new RecordDeliverableIssue(epics),
    createCommentThread: new CreateCommentThread(epics),
  }
}

/**
 * The work whose answer is already written down: the first work that waits on the agent and holds an
 * answer file. Only work that still waits is read, so an answer left behind by a stage somebody moved
 * on from is never written into the epic.
 */
function awaitingAnswerIn(
  works: readonly AgentWork[],
  artifactsDirectory: string,
): AwaitingAnswer | undefined {
  return works
    .map((work) => ({ work, answerPath: answerPathOf(work, artifactsDirectory) }))
    .find((candidate) => existsSync(candidate.answerPath))
}

function isWrittenAnswerRefusal(error: unknown): error is Error {
  return WRITTEN_ANSWER_REFUSALS.some((refusal) => error instanceof refusal)
}

/**
 * An answer is taken once it is written into the epic, so the run never writes the same answer twice
 * and the next run asks for the next stage instead of reading this one back.
 */
function takeAnswer(answerPath: string): void {
  rmSync(answerPath, { force: true })
}

/**
 * What the agent is asked to do: the prompt of the work, and the file its answer goes in. The run
 * remembers the prompt, so that the next run can tell whether the answer is about this prompt.
 */
function promptLinesOf(
  work: AgentWork | undefined,
  { options, prompts }: BridgeRun,
): readonly string[] {
  if (work === undefined) {
    return []
  }
  const answerPath = answerPathOf(work, options.artifactsDirectory)
  const prompt = workPromptOf(work)
  prompts.remember(answerPath, prompt)
  return [prompt, answerFileLineOf(answerPath)]
}

/**
 * The person can change anything while the agent is writing. An answer to an older prompt isn't
 * saved then. The replies to comments have their own check, because a new comment in one thread
 * doesn't make the reply in another one wrong.
 */
function requireNewestPrompt({ work, answerPath }: AwaitingAnswer, prompts: PrintedPrompts): void {
  if (work.kind !== 'comment' && !prompts.isNewest(answerPath, workPromptOf(work))) {
    throw new AgentAnswerIsOutdated('Your answer is for an older prompt.')
  }
}

/**
 * The answer written into the epic, whichever kind of work it answers. It goes through the same
 * commands the stand-in writes with, so an answer the agent wrote by hand lands exactly as one written
 * inside the run. An answer that is refused writes nothing and stays where the agent left it. The
 * refusal has the prompt as it is now, so the agent always knows what the factory waits for.
 */
async function writtenAnswerPassOf(
  awaiting: AwaitingAnswer,
  run: BridgeRun,
): Promise<AgentConnectPass | undefined> {
  try {
    requireNewestPrompt(awaiting, run.prompts)
    await writeAnswer(awaiting, run.options)
  } catch (error) {
    if (!isWrittenAnswerRefusal(error) && !isCommentReplyRefusal(error)) {
      throw error
    }
    return { lines: [error.message, ...promptLinesOf(awaiting.work, run)], exitCode: 1 }
  }
  takeAnswer(awaiting.answerPath)
  return undefined
}

async function writeAnswer(awaiting: AwaitingAnswer, options: AgentOptions): Promise<void> {
  const { work, answerPath } = awaiting
  switch (work.kind) {
    case 'stage':
      await writeStageMove({
        pending: work.pending,
        commands: stageWorkCommandsOf(options.artifactsDirectory),
        stageWriting: answeredIn(answerPath),
      })
      return
    case 'issue':
      await writeIssue({
        pending: work.pending,
        commands: issueWorkCommandsOf(options),
        stageWriting: answeredIn(answerPath),
      })
      return
    case 'comment':
      await writeCommentReplies({
        pending: work.pending,
        commands: commentRoundCommandsOf(options.artifactsDirectory),
        answer: jsonAnswerIn(answerPath),
      })
  }
}

function answeredIn(answerPath: string): StageWriting {
  return modelStageWriting(stageAnsweringIn(answerPath), repositoryPathsUnder(process.cwd()))
}

/**
 * What one look at the planning directory comes to. A look that wrote the agent's answer into its epic
 * ends the run whether or not a stage waits next, because the agent's move is finished and the person
 * is the one being waited on now. A look that found a stage waiting, or an answer to refuse, ends the
 * run too. A look that found neither is the bridge's own wait, and it says nothing.
 * @riviere-role main
 */
export type AgentConnectLook =
  | { readonly kind: 'looks again' }
  | { readonly kind: 'ends the run'; readonly pass: AgentConnectPass }

function askedLookOf(lines: readonly string[]): AgentConnectLook {
  if (lines.length === 0) {
    return { kind: 'looks again' }
  }
  return { kind: 'ends the run', pass: { lines, exitCode: 0 } }
}

/**
 * The end of a look that handed in the agent's answer: the work handed back to the person, so the run
 * says nothing about it and asks for the work that waits next, if any does.
 */
function handedInLookOf(works: readonly AgentWork[], run: BridgeRun): AgentConnectLook {
  return {
    kind: 'ends the run',
    pass: { lines: promptLinesOf(works.at(0), run), exitCode: 0 },
  }
}

/**
 * The look that writes the agent's answer into its epic. The person can change the epic at the same
 * moment. Nothing of the answer is saved then and its file is still there, so the bridge looks again
 * and writes the answer into the epic as it is by then.
 * @riviere-role main
 */
export async function lookAfterHandingIn(input: {
  readonly handIn: () => Promise<AgentConnectPass | undefined>
  readonly nextLook: () => Promise<AgentConnectLook>
}): Promise<AgentConnectLook> {
  try {
    const refusal = await input.handIn()
    return refusal === undefined ? await input.nextLook() : { kind: 'ends the run', pass: refusal }
  } catch (error) {
    if (
      error instanceof EpicRevisionConflictError ||
      error instanceof DocumentRevisionConflictError
    ) {
      return { kind: 'looks again' }
    }
    throw error
  }
}

/**
 * One look at the planning directory. An answer the agent left behind goes into its epic first, and
 * the work that waits next is asked for. For a refused answer, the look says why and asks again.
 */
async function lookPassOf(run: BridgeRun): Promise<AgentConnectLook> {
  const { artifactsDirectory } = run.options
  const works = await worksIn(artifactsDirectory)
  const awaiting = awaitingAnswerIn(works, artifactsDirectory)
  if (awaiting === undefined) {
    return askedLookOf(promptLinesOf(works.at(0), run))
  }
  return lookAfterHandingIn({
    handIn: () => writtenAnswerPassOf(awaiting, run),
    nextLook: async () => handedInLookOf(await worksIn(artifactsDirectory), run),
  })
}

function missingPlanningDirectoryPassOf(artifactsDirectory: string): AgentConnectPass {
  return {
    lines: [`The planning directory ${artifactsDirectory} is not there.`],
    exitCode: 1,
  }
}

/**
 * Looks at the planning directory until a stage waits on the agent, a comment round waits on it, or an
 * answer the bridge wrote is in its epic. A look that finds none of these says nothing, and the bridge
 * waits before it looks again: no epic is waiting on the agent yet, so there is nothing to do but wait
 * for one.
 */
async function passWhileNothingWaits(
  run: BridgeRun,
  wait: AgentConnectWait,
  presence: AgentPresenceBeacon,
): Promise<AgentConnectPass> {
  for (;;) {
    presence.recordSeen(run.options.artifactsDirectory)
    const look = await lookPassOf(run)
    switch (look.kind) {
      case 'looks again':
        await wait.untilNextLook()
        break
      case 'ends the run':
        return look.pass
    }
  }
}

/**
 * The bridge, driven by whichever agent reads its output. It looks at the planning directory once a
 * second and says nothing at all until work waits on the agent: a stage to open, follow up on or
 * draft, or a comment the person wrote and wants answered. The work that waits is printed as its
 * prompt and the file the answer goes in, and there the bridge ends so the agent can write. An answer
 * left in that file is written into its epic without a word, and there the bridge ends: the agent's
 * move is finished and the person is the one being waited on now, so the run says nothing when no work
 * waits next. For a refused answer, the bridge prints why and then the prompt as it is now. The exit
 * code isn't zero then.
 * @riviere-role main
 */
export async function runAgentConnect(input: AgentConnectInput): Promise<AgentConnectPass> {
  const options = agentOptionsOf({
    argv: input.argv,
    environment: input.environment,
    defaultArtifactsDirectory: PLANNING_ARTIFACTS_DIRECTORY,
  })
  if (!existsSync(options.artifactsDirectory)) {
    return missingPlanningDirectoryPassOf(options.artifactsDirectory)
  }
  return passWhileNothingWaits(
    { options, prompts: input.prompts },
    input.wait ?? waitOfInterval(CHECK_INTERVAL_MS),
    input.presence,
  )
}

/**
 * Everything the bridge says that the person can act on, as one pass: what a look came to, or the
 * sentence of a refusal thrown before a look could come to anything. The shell prints these lines on
 * the channel the prompts go out on, so a refusal reaches the agent beside the prompt it answers, and
 * only an error nobody expected keeps the error channel and its stack.
 * @riviere-role main
 */
export async function agentConnectPassOf(input: AgentConnectInput): Promise<AgentConnectPass> {
  try {
    return await runAgentConnect(input)
  } catch (error) {
    if (!isRefusal(error)) {
      throw error
    }
    return { lines: [error.message], exitCode: 1 }
  }
}

async function main(): Promise<void> {
  const pass = await agentConnectPassOf({
    argv: process.argv.slice(2),
    environment: process.env,
    presence: agentPresenceBeaconIn(process.cwd(), { nowMs: () => Date.now() }),
    prompts: printedPromptsIn(process.cwd()),
  })
  for (const line of pass.lines) {
    console.log(line)
  }
  process.exitCode = pass.exitCode
}

if (import.meta.url === `file://${process.argv[1]}`) {
  void main().catch((error: unknown) => {
    console.error('[agent connect] failed', error)
    process.exitCode = 1
  })
}
