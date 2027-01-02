import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { PlanningStage } from '@software-factory/planning-published-language'

/**
 * The file in `planning-stages/` that has the rules of a stage and the structure of its document.
 * Task creation has its rules in `task-creation.md`, but it has no questions and no document, so it
 * isn't in this list.
 */
const STAGE_FILES: Readonly<Partial<Record<PlanningStage, string>>> = {
  'problem-definition': 'problem-definition.md',
  'solution-exploration': 'solution-exploration.md',
  prd: 'prd.md',
  architecture: 'architecture.md',
  dogfooding: 'dogfooding.md',
  'delivery-planning': 'delivery-planning.md',
}

const SHARED_RULES_FILE = 'shared-rules.md'
const INTERVIEW_RULES_FILE = 'interviewing.md'
const COMMENT_RULES_FILE = 'comment-replies.md'
const ISSUE_RULES_FILE = 'task-creation.md'

export const STAGE_INSTRUCTIONS_DIRECTORY = fileURLToPath(
  new URL('../planning-stages/', import.meta.url),
)

/**
 * Whether this stage has a stage file. A stage without one has no questions and no document, so the
 * agent has nothing to write for it.
 */
export function stageHasStageFile(stage: PlanningStage): boolean {
  return STAGE_FILES[stage] !== undefined
}

/**
 * The stage file of a stage: what the stage decides, its rules and guidelines, what the questions
 * must find out and the structure of the document.
 * @riviere-role main
 */
export function stageRulesOf(stage: PlanningStage, directory: string): string | undefined {
  const file = STAGE_FILES[stage]
  return file === undefined ? undefined : readFileSync(path.join(directory, file), 'utf8')
}

/**
 * The rules that apply to everything the agent writes for an epic, whatever the stage is.
 * @riviere-role main
 */
export function sharedRulesOf(directory: string): string {
  return readFileSync(path.join(directory, SHARED_RULES_FILE), 'utf8')
}

/**
 * The rules for writing a round of questions.
 * @riviere-role main
 */
export function interviewRulesOf(directory: string): string {
  return readFileSync(path.join(directory, INTERVIEW_RULES_FILE), 'utf8')
}

/**
 * The rules for answering the person's comments.
 * @riviere-role main
 */
export function commentRulesOf(directory: string): string {
  return readFileSync(path.join(directory, COMMENT_RULES_FILE), 'utf8')
}

/**
 * The rules the GitHub issue of a deliverable has to follow.
 * @riviere-role main
 */
export function issueRulesOf(directory: string): string {
  return readFileSync(path.join(directory, ISSUE_RULES_FILE), 'utf8')
}
