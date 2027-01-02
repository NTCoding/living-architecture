import type { Workflow } from '@mastra/core/workflows'
import { createMastraScorers } from './mastra-scorer'
import { createMastraWorkflow } from './mastra-workflow'
import type {
  MastraGraphEntry,
  MastraStepDeclaration,
  MastraWorkflowDeclaration,
} from './mastra-workflow'

/** Half the runs are scored: enough to tell whether a cheaper model holds up, at half the cost. */
const SCORE_EVERY_OTHER_RUN = 0.5

/** @riviere-role external-client-model */
export interface MastraPlannedStep extends Omit<MastraStepDeclaration, 'scorers'> {
  readonly scoreWith:
    | ((judged: { readonly data: unknown; readonly outcome: unknown }) => number)
    | null
}

/** @riviere-role external-client-model */
export interface MastraStepTurn {
  readonly id: string
  readonly isLooped: boolean
  /** How many items the step takes at once, or null for a step that runs once. */
  readonly atOnce: number | null
}

/** @riviere-role external-client-model */
export type MastraPlannedStage =
  | { readonly kind: 'one'; readonly step: MastraStepTurn }
  | { readonly kind: 'together'; readonly steps: readonly MastraStepTurn[] }

/** @riviere-role external-client-model */
export interface MastraPlannedWorkflow extends Pick<
  MastraWorkflowDeclaration,
  'id' | 'onFailure' | 'onOutcome'
> {
  readonly stages: readonly MastraPlannedStage[]
  /** Null when no step loops. */
  readonly loopUntil: ((state: unknown) => boolean) | null
  readonly steps: readonly MastraPlannedStep[]
}

/**
 * Builds the workflow out of the order of its steps and what each step does.
 *
 * @riviere-role external-client-service
 */
export function createPlannedMastraWorkflow(
  planned: MastraPlannedWorkflow,
  scoring: { readonly shareOfRuns: number } = { shareOfRuns: SCORE_EVERY_OTHER_RUN },
): Workflow {
  const first = planned.steps[0]
  const last = planned.steps[planned.steps.length - 1]
  if (first === undefined || last === undefined) throw new WorkflowWithoutSteps(planned.id)
  return createMastraWorkflow({
    id: planned.id,
    inputSchema: first.inputSchema,
    outputSchema: last.outputSchema,
    entries: planned.stages.map((stage) => entryFor(stage, planned, scoring.shareOfRuns)),
    onFailure: planned.onFailure,
    onOutcome: planned.onOutcome,
  })
}

function entryFor(
  stage: MastraPlannedStage,
  planned: MastraPlannedWorkflow,
  rate: number,
): MastraGraphEntry {
  if (stage.kind === 'together') {
    return {
      kind: 'together',
      steps: stage.steps.map(({ id }) => declarationFor(id, planned.steps, rate)),
    }
  }
  const { id, isLooped, atOnce } = stage.step
  const declaration = declarationFor(id, planned.steps, rate)
  if (atOnce !== null) return { kind: 'for-each', step: declaration, atOnce }
  if (!isLooped) return { kind: 'one', step: declaration }
  if (planned.loopUntil === null) throw new LoopWithoutAnEnd(id)
  return { kind: 'looped', step: declaration, until: planned.loopUntil }
}

function declarationFor(
  id: string,
  steps: readonly MastraPlannedStep[],
  rate: number,
): MastraStepDeclaration {
  const found = steps.find((step) => step.id === id)
  if (found === undefined) throw new WorkflowWithoutSteps(id)
  const score = found.scoreWith
  if (score === null) return { ...found, scorers: {} }
  return {
    ...found,
    scorers: createMastraScorers({
      id: `${id}-quality`,
      description: `How well the ${id} step did its work, so a cheaper model can be judged on it.`,
      rate,
      score,
    }),
  }
}

class WorkflowWithoutSteps extends Error {
  constructor(id: string) {
    super(`The workflow ${id} has a step with no behaviour.`)
    this.name = 'WorkflowWithoutSteps'
  }
}

class LoopWithoutAnEnd extends Error {
  constructor(id: string) {
    super(`The step ${id} loops but the workflow does not say when the loop ends.`)
    this.name = 'LoopWithoutAnEnd'
  }
}
