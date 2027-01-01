import path from 'node:path'
import {
  EpicListLoader,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  ListEpics,
} from '@software-factory/planning-use-cases'
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
import type { PlanningStageMove } from '@software-factory/planning-published-language'
import { commentWorkPromptOf, pendingCommentWorkOf, type CommentWorkPending } from './comment-work'
import { issuePrompt } from './issue-prompt'
import { pendingIssueWorkOf, type IssueWorkPending } from './issue-work'
import { planningPathsOf } from './planning-paths'
import { commentRulesOf, sharedRulesOf, STAGE_INSTRUCTIONS_DIRECTORY } from './stage-instructions'
import { pendingStageWorkOf, stageWorkPromptOf, type StageWorkPending } from './stage-work'

const JSON_ANSWER_FILE = '.agent-answer.json'
const MARKDOWN_ANSWER_FILE = '.agent-answer.md'
const ANSWER_FILE_PREFIX = 'Answer file: '

/**
 * One thing an epic waits on the agent for: the move a stage is to make, the GitHub issue of a
 * deliverable, or the comment round the person asked for.
 * @riviere-role main
 */
export type AgentWork =
  | { readonly kind: 'stage'; readonly pending: StageWorkPending }
  | { readonly kind: 'issue'; readonly pending: IssueWorkPending }
  | { readonly kind: 'comment'; readonly pending: CommentWorkPending }

/**
 * The two files an agent answers in, and which move answers in which. A round of questions and a round
 * of replies carry fields, so their answers are the JSON file; a draft and an issue are what a person
 * reads, so each is the markdown file, where the prose is the prose and nothing escapes its line breaks.
 * The move decides the file, so a move the factory adds does not compile until somebody decides its.
 * @riviere-role main
 */
export type AgentAnswerFile = typeof JSON_ANSWER_FILE | typeof MARKDOWN_ANSWER_FILE

function answerFileOf(work: AgentWork): AgentAnswerFile {
  switch (work.kind) {
    case 'stage':
      return stageAnswerFileOf(work.pending.move)
    case 'issue':
      return MARKDOWN_ANSWER_FILE
    case 'comment':
      return JSON_ANSWER_FILE
  }
}

function stageAnswerFileOf(move: PlanningStageMove): AgentAnswerFile {
  switch (move) {
    case 'opening round':
    case 'follow-up round':
      return JSON_ANSWER_FILE
    case 'draft':
      return MARKDOWN_ANSWER_FILE
  }
}

/**
 * Where the answer to one epic's work goes: a file beside the epic's planning documents, named at the
 * top of the epic's directory so the documents the page lists never include it. The run prints this
 * path and reads it again, so nothing is passed between the two runs but the file itself.
 * @riviere-role main
 */
export function answerPathOf(work: AgentWork, artifactsDirectory: string): string {
  return path.join(artifactsDirectory, work.pending.working.epicSlug, answerFileOf(work))
}

/** @riviere-role main */
export function workPromptOf(work: AgentWork): string {
  switch (work.kind) {
    case 'stage':
      return stageWorkPromptOf(work.pending)
    case 'issue':
      return issuePrompt(work.pending.briefing)
    case 'comment':
      return commentWorkPromptOf(work.pending, {
        sharedRules: sharedRulesOf(STAGE_INSTRUCTIONS_DIRECTORY),
        commentRules: commentRulesOf(STAGE_INSTRUCTIONS_DIRECTORY),
      })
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

async function worksOfEpic(input: {
  readonly epicSlug: string
  readonly artifactsDirectory: string
  readonly storage: GitFilesystemPlanningStorageClient
}): Promise<readonly AgentWork[]> {
  const { epicSlug, artifactsDirectory } = input
  const workspace = await new GetEpicWorkspace(new EpicWorkspaceLoader(input.storage)).execute({
    epicSlug,
  })
  const sources = {
    epicSlug,
    workspace,
    stageInstructionsDirectory: STAGE_INSTRUCTIONS_DIRECTORY,
    paths: planningPathsOf({ artifactsDirectory, epicSlug, repositoryRoot: process.cwd() }),
  }
  const stage = pendingStageWorkOf(sources)
  const issue = pendingIssueWorkOf(sources)
  const comment = pendingCommentWorkOf({ epicSlug, workspace })
  return [
    ...(stage === undefined ? [] : [{ kind: 'stage', pending: stage } as const]),
    ...(issue === undefined ? [] : [{ kind: 'issue', pending: issue } as const]),
    ...(comment === undefined ? [] : [{ kind: 'comment', pending: comment } as const]),
  ]
}

/**
 * The work the active epics wait on the agent for, in the order the epics are held: every stage and
 * every GitHub issue that waits on the agent, then every comment round the person asked for. A stage
 * whose last round the person is still answering waits on the person instead and asks nothing, so it
 * is no work at all. A stage's move is what carries the epic on, and a comment is answered between two
 * moves, so a stage that waits is put to the agent before the comments on the epic are.
 * @riviere-role main
 */
export async function worksIn(artifactsDirectory: string): Promise<readonly AgentWork[]> {
  const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
  const activeEpics = await new ListEpics(new EpicListLoader(storage)).execute({
    archiveState: 'active',
  })
  const works = (
    await Promise.all(
      activeEpics.epics.map((epic) =>
        worksOfEpic({ epicSlug: epic.slug, artifactsDirectory, storage }),
      ),
    )
  ).flat()
  return [
    ...works.filter((work) => work.kind !== 'comment'),
    ...works.filter((work) => work.kind === 'comment'),
  ]
}
