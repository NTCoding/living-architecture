import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { PlanningStage } from '@software-factory/planning-published-language'

interface StageInstructionFileNames {
  readonly objectives: string
  readonly approvalChecks: string | undefined
}

/**
 * The stage files the maintainer workflow already writes. Drafting and approval are two stages
 * there and one stage here, so the two stages the factory merged read both of their files: the
 * drafting objectives are what the questions have to satisfy, and the approval checks are what the
 * answers have to survive. Task creation and planning complete ask nothing, so they hold no file.
 */
const STAGE_INSTRUCTION_FILES: Readonly<Partial<Record<PlanningStage, StageInstructionFileNames>>> =
  {
    'problem-definition': { objectives: 'problem-definition.md', approvalChecks: undefined },
    'solution-exploration': { objectives: 'solution-exploration.md', approvalChecks: undefined },
    prd: { objectives: 'prd-drafting.md', approvalChecks: 'prd-approval.md' },
    architecture: {
      objectives: 'architecture-drafting.md',
      approvalChecks: 'architecture-approval.md',
    },
    dogfooding: { objectives: 'dogfooding.md', approvalChecks: undefined },
    'delivery-planning': { objectives: 'delivery-planning.md', approvalChecks: undefined },
  }

export const STAGE_INSTRUCTIONS_DIRECTORY = fileURLToPath(
  new URL('../../dev-workflow-v2/planning-stages/', import.meta.url),
)

/**
 * The instruction the agent satisfies before a stage can be approved, read from the stage files the
 * maintainer workflow already writes. A stage without them has no objectives for the model to read,
 * so that stage keeps the scripted stand-in.
 */
export interface StageInstructions {
  readonly objectives: string
  readonly approvalChecks: string | undefined
}

/**
 * Whether the maintainer workflow writes this stage a file. A stage it writes none for asks nothing
 * and produces no document, so a run with an assistant keeps the stand-in for that stage alone.
 */
export function stageHasStageFile(stage: PlanningStage): boolean {
  return STAGE_INSTRUCTION_FILES[stage] !== undefined
}

export function stageInstructionsOf(
  stage: PlanningStage,
  directory: string,
): StageInstructions | undefined {
  const files = STAGE_INSTRUCTION_FILES[stage]
  if (files === undefined) {
    return undefined
  }
  return {
    objectives: readFileSync(path.join(directory, files.objectives), 'utf8'),
    approvalChecks: approvalChecksOf(files, directory),
  }
}

function approvalChecksOf(files: StageInstructionFileNames, directory: string): string | undefined {
  if (files.approvalChecks === undefined) {
    return undefined
  }
  return readFileSync(path.join(directory, files.approvalChecks), 'utf8')
}
