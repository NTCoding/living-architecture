import {
  PLANNING_STAGES,
  PlanningQuestionRounds,
  type ArchiveState,
  type PlanningDocumentSnapshot,
  type PlanningDocumentType,
  type PlanningStage,
  type PlanningStageDefinition,
  type PlanningStagePhase,
  type PlanningStageQuestions,
  type PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { InvalidStageTransitionError } from './planning-errors'

const STAGE_DEFINITIONS: Readonly<Record<PlanningStage, PlanningStageDefinition>> = {
  'problem-definition': {
    stage: 'problem-definition',
    ordinal: 1,
    label: 'Problem definition',
    agentWork:
      'Interviews you about who has the problem, what it is, where and when it happens, and why it matters, then writes the problem definition from your answers.',
    produces: 'problem-definition',
  },
  'solution-exploration': {
    stage: 'solution-exploration',
    ordinal: 2,
    label: 'Solution exploration',
    agentWork:
      'Explores the options against the four product risks and writes the concept you select.',
    produces: 'solution-exploration',
  },
  prd: {
    stage: 'prd',
    ordinal: 3,
    label: 'PRD',
    agentWork: 'Writes the PRD from the two approved artefacts.',
    produces: 'prd',
  },
  architecture: {
    stage: 'architecture',
    ordinal: 4,
    label: 'Architecture',
    agentWork:
      'Checks feasibility, names the ownership and boundaries, designs the components and writes the confirmations.',
    produces: 'architecture',
  },
  dogfooding: {
    stage: 'dogfooding',
    ordinal: 5,
    label: 'Dogfooding',
    agentWork:
      'Extracts what has to be dogfooded from the approved artefacts and writes the blockers.',
    produces: 'dogfooding',
  },
  'delivery-planning': {
    stage: 'delivery-planning',
    ordinal: 6,
    label: 'Delivery planning',
    agentWork:
      'Breaks the work into milestones and deliverables, each with an outcome name and acceptance criteria.',
    produces: 'delivery',
  },
  'task-creation': {
    stage: 'task-creation',
    ordinal: 7,
    label: 'Task creation',
    agentWork: 'Creates the GitHub milestone and one issue per deliverable.',
    produces: undefined,
  },
  'planning-complete': {
    stage: 'planning-complete',
    ordinal: 8,
    label: 'Planning complete',
    agentWork: 'Nothing. Planning is finished and implementation runs per issue.',
    produces: undefined,
  },
}

function isDraftWritten(document: PlanningDocumentSnapshot | undefined): boolean {
  return document !== undefined && document.status !== 'missing'
}

/**
 * @riviere-role domain-service
 * @riviere-role-justification Which stage writes a document is the same for every epic, so no aggregate instance owns it. A stage owns exactly one document, and that document is edited on that stage only.
 */
export function planningStagesProducingDocument(
  documentType: PlanningDocumentType,
): readonly PlanningStage[] {
  return PLANNING_STAGES.filter((stage) => STAGE_DEFINITIONS[stage].produces === documentType)
}

/**
 * @riviere-role value-object
 * How far one epic's planning has got: its stage, the documents written so far and the
 * questionnaires asked at each stage. Which phase the stage is in, which document the stage
 * writes and how the stage rail reads all follow from those three facts and from nothing else,
 * so they are answered here rather than by a free function that rebuilds the same input.
 */
export class PlanningProgress {
  declare private readonly brand: 'PlanningProgress'

  private constructor(
    private readonly stage: PlanningStage,
    private readonly documents: readonly PlanningDocumentSnapshot[],
    private readonly questions: readonly PlanningStageQuestions[],
  ) {}

  static fromSnapshots(input: {
    readonly stage: PlanningStage
    readonly documents: readonly PlanningDocumentSnapshot[]
    readonly questions: readonly PlanningStageQuestions[]
  }): PlanningProgress {
    return new PlanningProgress(input.stage, input.documents, input.questions)
  }

  assertTransitionAllowed(next: PlanningStage, archiveState: ArchiveState): void {
    if (archiveState === 'shipped') {
      throw new InvalidStageTransitionError('Cannot transition a shipped epic.')
    }
    if (this.stage === next) {
      throw new InvalidStageTransitionError(`Epic is already at stage '${this.stage}'.`)
    }
    const currentIdx = PLANNING_STAGES.indexOf(this.stage)
    const nextIdx = PLANNING_STAGES.indexOf(next)
    if (nextIdx > currentIdx + 1) {
      throw new InvalidStageTransitionError(
        `Cannot skip planning stages from '${this.stage}' directly to '${next}'.`,
      )
    }
  }

  nextStageAfter(archiveState: ArchiveState): PlanningStage {
    if (archiveState === 'shipped') {
      throw new InvalidStageTransitionError('Cannot advance a shipped epic.')
    }
    const currentIdx = PLANNING_STAGES.indexOf(this.stage)
    const next = PLANNING_STAGES[currentIdx + 1]
    if (next === undefined) {
      throw new InvalidStageTransitionError(`Epic is already at final stage '${this.stage}'.`)
    }
    return next
  }

  definition(): PlanningStageDefinition {
    return STAGE_DEFINITIONS[this.stage]
  }

  documentType(): PlanningDocumentType | undefined {
    return this.definition().produces
  }

  private stageDocument(documentType: PlanningDocumentType): PlanningDocumentSnapshot | undefined {
    return this.documents.find((candidate) => candidate.docType === documentType)
  }

  phase(): PlanningStagePhase | undefined {
    const definition = this.definition()
    if (definition.ordinal === PLANNING_STAGES.length) {
      return undefined
    }
    if (definition.produces === undefined) {
      return { status: 'drafting' }
    }
    const document = this.stageDocument(definition.produces)
    const stageQuestions = this.questions.find((candidate) => candidate.stage === this.stage)
    if (stageQuestions === undefined) {
      if (isDraftWritten(document)) {
        return { status: 'drafting' }
      }
      return { status: 'preparing', preparation: 'questionnaire', waitingOn: 'agent' }
    }
    const rounds = PlanningQuestionRounds.fromStageQuestions(stageQuestions)
    if (rounds.beingAsked() !== undefined) {
      return { status: 'preparing', preparation: 'questionnaire', waitingOn: 'you' }
    }
    if (isDraftWritten(document)) {
      return { status: 'drafting' }
    }
    if (rounds.needsAnotherRound()) {
      return { status: 'preparing', preparation: 'questionnaire', waitingOn: 'agent' }
    }
    return { status: 'preparing', preparation: 'first-draft', waitingOn: 'agent' }
  }

  requireDrafting(): void {
    if (this.phase()?.status !== 'drafting') {
      throw new InvalidStageTransitionError(
        `Cannot approve the draft of stage '${this.stage}' before its drafting phase.`,
      )
    }
  }

  rail(): readonly PlanningStageRailRow[] {
    const currentOrdinal = this.definition().ordinal
    return PLANNING_STAGES.map((stage) => {
      const definition = STAGE_DEFINITIONS[stage]
      const base = { ...definition, documentType: definition.produces }
      if (definition.ordinal < currentOrdinal) {
        return { ...base, state: 'complete', phase: undefined }
      }
      if (definition.ordinal > currentOrdinal) {
        return { ...base, state: 'locked', phase: undefined }
      }
      return { ...base, state: 'current', phase: this.phase() }
    })
  }
}
