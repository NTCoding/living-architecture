import path from 'node:path'
import {
  EpicListLoader,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  ListEpics,
} from '@software-factory/planning-use-cases'
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
import { commentWorkPromptOf, pendingCommentWorkOf, type CommentWorkPending } from './comment-work'
import { STAGE_INSTRUCTIONS_DIRECTORY } from './stage-instructions'
import { pendingStageWorkOf, stageWorkPromptOf, type StageWorkPending } from './stage-work'

const AGENT_ANSWER_FILE_NAME = '.agent-answer.json'
const ANSWER_FILE_PREFIX = 'Answer file: '

/**
 * One thing an epic waits on the agent for: the move a stage is to make, or the comment round the
 * person asked for.
 * @riviere-role main
 */
export type AgentWork =
  | { readonly kind: 'stage'; readonly pending: StageWorkPending }
  | { readonly kind: 'comment'; readonly pending: CommentWorkPending }

/** What one active epic waits on the agent for, read from one look at its workspace. */
interface EpicWork {
  readonly stage: StageWorkPending | undefined
  readonly comments: CommentWorkPending | undefined
}

/**
 * Where the answer to one epic's work goes: a file beside the epic's planning documents, named at the
 * top of the epic's directory so the documents the page lists never include it. The run prints this
 * path and reads it again, so nothing is passed between the two runs but the file itself.
 * @riviere-role main
 */
export function agentAnswerPathIn(artifactsDirectory: string, epicSlug: string): string {
  return path.join(artifactsDirectory, epicSlug, AGENT_ANSWER_FILE_NAME)
}

/** @riviere-role main */
export function answerPathOf(work: AgentWork, artifactsDirectory: string): string {
  return agentAnswerPathIn(artifactsDirectory, work.pending.working.epicSlug)
}

/** @riviere-role main */
export function workPromptOf(work: AgentWork): string {
  switch (work.kind) {
    case 'stage':
      return stageWorkPromptOf(work.pending)
    case 'comment':
      return commentWorkPromptOf(work.pending)
  }
}

/**
 * What the agent is asked to do next: the prompt of the work that waits, and the file its answer goes
 * in. Nothing waiting is nothing to say.
 * @riviere-role main
 */
export function promptLinesOf(
  works: readonly AgentWork[],
  artifactsDirectory: string,
): readonly string[] {
  const firstWork = works.at(0)
  if (firstWork === undefined) {
    return []
  }
  return [
    workPromptOf(firstWork),
    `${ANSWER_FILE_PREFIX}${answerPathOf(firstWork, artifactsDirectory)}`,
  ]
}

async function workOfEpic(
  epicSlug: string,
  storage: GitFilesystemPlanningStorageClient,
): Promise<EpicWork> {
  const workspace = await new GetEpicWorkspace(new EpicWorkspaceLoader(storage)).execute({
    epicSlug,
  })
  return {
    stage: pendingStageWorkOf({
      epicSlug,
      workspace,
      stageInstructionsDirectory: STAGE_INSTRUCTIONS_DIRECTORY,
    }),
    comments: pendingCommentWorkOf({ epicSlug, workspace }),
  }
}

function stageWorkOf(work: EpicWork): readonly AgentWork[] {
  return work.stage === undefined ? [] : [{ kind: 'stage', pending: work.stage }]
}

function commentWorkOf(work: EpicWork): readonly AgentWork[] {
  return work.comments === undefined ? [] : [{ kind: 'comment', pending: work.comments }]
}

/**
 * The work the active epics wait on the agent for, in the order the epics are held: every stage that
 * waits on the agent, then every comment round the person asked for. A stage whose last round the
 * person is still answering waits on the person instead and asks nothing, so it is no work at all. A
 * stage's move is what carries the epic on, and a comment is answered between two moves, so a stage
 * that waits is put to the agent before the comments on the epic are.
 * @riviere-role main
 */
export async function worksIn(artifactsDirectory: string): Promise<readonly AgentWork[]> {
  const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
  const activeEpics = await new ListEpics(new EpicListLoader(storage)).execute({
    archiveState: 'active',
  })
  const works = await Promise.all(activeEpics.epics.map((epic) => workOfEpic(epic.slug, storage)))
  return [...works.flatMap(stageWorkOf), ...works.flatMap(commentWorkOf)]
}
