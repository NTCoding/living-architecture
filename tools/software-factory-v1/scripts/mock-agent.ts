import { DocumentRevisionConflictError } from '@software-factory/planning-domain-model'
import {
  AnswerCommentRound,
  CompleteAgentRequest,
  CreateCommentThread,
  EpicListLoader,
  EpicRepository,
  EpicRevisionConflictError,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  ListEpics,
  PublishPlanningStageQuestions,
  RecordAgentEdit,
  RecordDeliverableIssue,
  WritePlanningDocument,
  type EpicWorkspaceQueryModel,
} from '@software-factory/planning-use-cases'
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
import { AgentAnswerIsOutdated } from './agent-answer'
import { agentOptionsOf, type AgentOptions } from './agent-options'
import { writeCommentReplies, type CommentRoundCommands } from './comment-replies'
import { commentWorkPromptOf, pendingCommentWorkOf } from './comment-work'
import { agentPresenceBeaconIn } from './agent-presence-beacon'
import { gitHubCliOf } from './issue-tracker-cli'
import { pendingIssueWorkOf, writeIssue, type IssueWorkCommands } from './issue-work'
import { planningPathsOf } from './planning-paths'
import { SANDBOX_ARTIFACTS_DIRECTORY } from './seed-sandbox'
import { commentRulesOf, sharedRulesOf, STAGE_INSTRUCTIONS_DIRECTORY } from './stage-instructions'
import {
  nextStageMove,
  standInThinkingAt,
  type StageThinking,
  type StageWorkCommands,
} from './stage-work'
import type { StageWriting } from './stage-writing'
import { stageWritingFromEnvironment } from './stage-writings'

const POLL_INTERVAL_MS = 600
const PAUSE_AFTER_FAILURE_MS = 30_000

interface MockAgentDependencies extends StageWorkCommands, IssueWorkCommands, CommentRoundCommands {
  readonly artifactsDirectory: string
  readonly completeAgentRequest: Pick<CompleteAgentRequest, 'execute'>
  readonly getEpicWorkspace: Pick<GetEpicWorkspace, 'execute'>
  readonly stageWriting: StageWriting
}

async function acknowledgeNotifiedRequests(input: {
  readonly epicSlug: string
  readonly workspace: EpicWorkspaceQueryModel
  readonly deps: MockAgentDependencies
  readonly thinking: StageThinking
}): Promise<string | undefined> {
  const notified = input.workspace.agentRequests.find((request) => request.job === 'agent-notified')
  if (notified === undefined) {
    return undefined
  }
  if (!input.thinking.hasThoughtLongEnough(`${input.epicSlug}:${notified.stage}:agent-notified`)) {
    return undefined
  }
  await input.deps.completeAgentRequest.execute({
    epicSlug: input.epicSlug,
    job: 'agent-notified',
    stage: notified.stage,
  })
  return `reviewed edits for ${notified.stage} of ${input.epicSlug}`
}

/**
 * Answers the comments the person wants answered. The scripted stand-in can't read a comment, so it
 * leaves them for the agent somebody connects. A model needs minutes for its replies, so they are
 * checked against the epic as it is by then.
 */
async function answerComments(input: {
  readonly epicSlug: string
  readonly workspace: EpicWorkspaceQueryModel
  readonly deps: MockAgentDependencies
}): Promise<string | undefined> {
  const { stageInstructionsDirectory, stageWriting } = input.deps
  const { commentReplies } = stageWriting
  const { epicSlug } = input
  const pending = pendingCommentWorkOf(input)
  if (commentReplies === undefined || pending === undefined) {
    return undefined
  }
  const prompt = commentWorkPromptOf(pending, {
    sharedRules: sharedRulesOf(stageInstructionsDirectory),
    commentRules: commentRulesOf(stageInstructionsDirectory),
  })
  const answer = await commentReplies(prompt)
  const workspace = await input.deps.getEpicWorkspace.execute({ epicSlug })
  const stillPending = pendingCommentWorkOf({ epicSlug, workspace })
  if (stillPending === undefined) {
    return `left the comments on ${epicSlug}, because nobody waits for a reply any more`
  }
  await writeCommentReplies({ pending: stillPending, commands: input.deps, answer })
  return `answered the comments on ${epicSlug}`
}

async function nextMoveFor(
  epicSlug: string,
  deps: MockAgentDependencies,
): Promise<string | undefined> {
  const workspace = await deps.getEpicWorkspace.execute({ epicSlug })
  const answered = await answerComments({ epicSlug, workspace, deps })
  if (answered !== undefined) {
    return answered
  }
  const thinking = standInThinkingAt(Date.parse(deps.nowIso))
  const acknowledged = await acknowledgeNotifiedRequests({ epicSlug, workspace, deps, thinking })
  if (acknowledged !== undefined) {
    return acknowledged
  }
  const paths = planningPathsOf({
    artifactsDirectory: deps.artifactsDirectory,
    epicSlug,
    repositoryRoot: process.cwd(),
  })
  const pendingIssue = pendingIssueWorkOf({
    epicSlug,
    workspace,
    stageInstructionsDirectory: deps.stageInstructionsDirectory,
    paths,
  })
  if (pendingIssue !== undefined) {
    return writeIssue({ pending: pendingIssue, commands: deps, stageWriting: deps.stageWriting })
  }
  return nextStageMove({
    epicSlug,
    workspace,
    commands: deps,
    stageWriting: deps.stageWriting,
    thinking,
    paths,
  })
}

/**
 * One pass of the mock agent. The sandbox has no agent of its own, so this stands in for it the
 * way the fixture issue tracker stands in for GitHub: it asks the stage's opening round as the
 * stage opens, follows it up with a round read from your answers, and then writes the draft and the
 * one comment it had to make. At task creation it opens the GitHub issues, one in each pass. When an
 * epic fails, the pass still waits for the others, so that no epic is worked on twice at once.
 */
export async function runMockAgentOnce(input: {
  readonly artifactsDirectory: string
  readonly gitHub: IssueWorkCommands['gitHub']
  readonly nowIso: string
  readonly stageWriting: StageWriting
}): Promise<readonly string[]> {
  const storage = new GitFilesystemPlanningStorageClient({
    artifactsDirectory: input.artifactsDirectory,
  })
  const epics = new EpicRepository(storage)
  const deps: MockAgentDependencies = {
    artifactsDirectory: input.artifactsDirectory,
    nowIso: input.nowIso,
    gitHub: input.gitHub,
    answerCommentRound: new AnswerCommentRound(epics),
    publishQuestions: new PublishPlanningStageQuestions(epics),
    writeDocument: new WritePlanningDocument(epics),
    getEpicWorkspace: new GetEpicWorkspace(new EpicWorkspaceLoader(storage)),
    createCommentThread: new CreateCommentThread(epics),
    recordAgentEdit: new RecordAgentEdit(epics),
    completeAgentRequest: new CompleteAgentRequest(epics),
    recordDeliverableIssue: new RecordDeliverableIssue(epics),
    stageWriting: input.stageWriting,
    stageInstructionsDirectory: STAGE_INSTRUCTIONS_DIRECTORY,
  }
  const activeEpics = await new ListEpics(new EpicListLoader(storage)).execute({
    archiveState: 'active',
  })
  const passes = activeEpics.epics.map((epic) => nextMoveFor(epic.slug, deps))
  await Promise.allSettled(passes)
  const moves = await Promise.all(passes)
  return moves.filter((move): move is string => move !== undefined)
}

/**
 * How long the agent waits after a pass that failed. The person can change an epic at the same moment,
 * and then the agent looks again at once. After any other failure it waits, because each try can cost
 * money.
 */
export function pauseAfterFailure(error: unknown): number {
  const changedMeanwhile = [
    AgentAnswerIsOutdated,
    DocumentRevisionConflictError,
    EpicRevisionConflictError,
  ].some((change) => error instanceof change)
  return changedMeanwhile ? POLL_INTERVAL_MS : PAUSE_AFTER_FAILURE_MS
}

export function startMockAgent(options: AgentOptions): void {
  const presence = agentPresenceBeaconIn(process.cwd(), { nowMs: () => Date.now() })
  const stageWriting = stageWritingFromEnvironment()
  const gitHub = gitHubCliOf(options.issuesFilePath)
  const tick = (): void => {
    presence.recordSeen(options.artifactsDirectory)
    void runMockAgentOnce({
      artifactsDirectory: options.artifactsDirectory,
      gitHub,
      nowIso: new Date().toISOString(),
      stageWriting,
    })
      .then((moves) => {
        moves.forEach((move) => console.log(`[mock agent] ${move}`))
        setTimeout(tick, POLL_INTERVAL_MS)
      })
      .catch((error: unknown) => {
        console.error('[mock agent] failed', error)
        setTimeout(tick, pauseAfterFailure(error))
      })
  }
  tick()
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const options = agentOptionsOf({
    argv: process.argv.slice(2),
    environment: process.env,
    defaultArtifactsDirectory: SANDBOX_ARTIFACTS_DIRECTORY,
  })
  startMockAgent(options)
  console.log('[mock agent] watching', options.artifactsDirectory)
}
