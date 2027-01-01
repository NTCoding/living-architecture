import {
  PLANNING_STAGE_NAMES,
  PLANNING_STAGES,
  PlanningQuestionRounds,
  type ArchiveState,
  type PlannedDeliverable,
  type PlanningDocumentSnapshot,
  type PlanningDocumentType,
  type PlanningStage,
  type PlanningStageDefinition,
  type PlanningStageMove,
  type PlanningStagePhase,
  type PlanningStageQuestions,
  type PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { DeliveryPlan } from './delivery-plan'
import { PlanningDocument } from './planning-document'

/** @riviere-role domain-error */
export class InvalidStageTransitionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidStageTransitionError'
  }
}

const STAGE_DEFINITIONS: Readonly<Record<PlanningStage, PlanningStageDefinition>> = {
  'problem-definition': {
    stage: 'problem-definition',
    ordinal: 1,
    label: PLANNING_STAGE_NAMES['problem-definition'],
    agentWork:
      'Interviews you about who has the problem, what it is, where and when it happens, and why it matters, then writes the problem definition from your answers.',
    produces: 'problem-definition',
  },
  'solution-exploration': {
    stage: 'solution-exploration',
    ordinal: 2,
    label: PLANNING_STAGE_NAMES['solution-exploration'],
    agentWork:
      'Explores the options against the four product risks and writes the concept you select.',
    produces: 'solution-exploration',
  },
  prd: {
    stage: 'prd',
    ordinal: 3,
    label: PLANNING_STAGE_NAMES.prd,
    agentWork: 'Writes the PRD from the two approved artefacts.',
    produces: 'prd',
  },
  architecture: {
    stage: 'architecture',
    ordinal: 4,
    label: PLANNING_STAGE_NAMES.architecture,
    agentWork:
      'Checks feasibility, names the ownership and boundaries, designs the components and writes the confirmations.',
    produces: 'architecture',
  },
  dogfooding: {
    stage: 'dogfooding',
    ordinal: 5,
    label: PLANNING_STAGE_NAMES.dogfooding,
    agentWork:
      'Extracts what has to be dogfooded from the approved artefacts and writes the blockers.',
    produces: 'dogfooding',
  },
  'delivery-planning': {
    stage: 'delivery-planning',
    ordinal: 6,
    label: PLANNING_STAGE_NAMES['delivery-planning'],
    agentWork:
      'Breaks the work into milestones and deliverables, each with an outcome name and acceptance criteria.',
    produces: 'delivery',
  },
  'task-creation': {
    stage: 'task-creation',
    ordinal: 7,
    label: PLANNING_STAGE_NAMES['task-creation'],
    agentWork: 'Creates the GitHub milestone and one issue per deliverable.',
    produces: undefined,
  },
  'planning-complete': {
    stage: 'planning-complete',
    ordinal: 8,
    label: PLANNING_STAGE_NAMES['planning-complete'],
    agentWork: 'Nothing. Planning is finished and implementation runs per issue.',
    produces: undefined,
  },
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
    private readonly documents: readonly PlanningDocument[],
    private readonly questions: readonly PlanningStageQuestions[],
  ) {}

  static fromSnapshots(input: {
    readonly stage: PlanningStage
    readonly documents: readonly PlanningDocumentSnapshot[]
    readonly questions: readonly PlanningStageQuestions[]
  }): PlanningProgress {
    return new PlanningProgress(
      input.stage,
      input.documents.map((document) => PlanningDocument.fromSnapshot(document)),
      input.questions,
    )
  }

  requireEarlierStage(target: PlanningStage, archiveState: ArchiveState): void {
    if (archiveState === 'shipped') {
      throw new InvalidStageTransitionError('Cannot return a shipped epic to a planning stage.')
    }
    if (PLANNING_STAGES.indexOf(target) >= PLANNING_STAGES.indexOf(this.stage)) {
      throw new InvalidStageTransitionError(
        `Epic is at stage '${this.stage}' and can only return to an earlier stage than that, not to '${target}'. Approving a stage is what moves an epic forward.`,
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

  stagesProducingDocument(documentType: PlanningDocumentType): readonly PlanningStage[] {
    return PLANNING_STAGES.filter((stage) => STAGE_DEFINITIONS[stage].produces === documentType)
  }

  /** The documents of this stage and of every stage after it. */
  documentTypesFromHere(): readonly PlanningDocumentType[] {
    return PLANNING_STAGES.slice(PLANNING_STAGES.indexOf(this.stage))
      .map((stage) => STAGE_DEFINITIONS[stage].produces)
      .filter((documentType) => documentType !== undefined)
  }

  /**
   * The document a reader sees first: the one the stage produces, or the last one produced before a
   * stage that produces none.
   */
  activeDocumentType(): PlanningDocumentType {
    const stagesSoFar = PLANNING_STAGES.slice(0, PLANNING_STAGES.indexOf(this.stage) + 1)
    return stagesSoFar.reduce<PlanningDocumentType>(
      (latest, stage) => STAGE_DEFINITIONS[stage].produces ?? latest,
      'problem-definition',
    )
  }

  private isDraftWritten(documentType: PlanningDocumentType): boolean {
    return this.documents.some(
      (candidate) => candidate.docType === documentType && candidate.isWritten(),
    )
  }

  phase(): PlanningStagePhase | undefined {
    const definition = this.definition()
    if (definition.ordinal === PLANNING_STAGES.length) {
      return undefined
    }
    if (definition.produces === undefined) {
      return this.deliverablesWithoutIssue().length === 0
        ? { status: 'drafting' }
        : { status: 'preparing', preparation: 'github-issues', waitingOn: 'agent' }
    }
    const draftIsWritten = this.isDraftWritten(definition.produces)
    const stageQuestions = this.stageQuestions()
    if (stageQuestions === undefined) {
      if (draftIsWritten) {
        return { status: 'drafting' }
      }
      return { status: 'preparing', preparation: 'questionnaire', waitingOn: 'agent' }
    }
    const rounds = PlanningQuestionRounds.fromStageQuestions(stageQuestions)
    if (rounds.beingAsked() !== undefined) {
      return { status: 'preparing', preparation: 'questionnaire', waitingOn: 'you' }
    }
    if (draftIsWritten) {
      return { status: 'drafting' }
    }
    if (rounds.needsAnotherRound()) {
      return { status: 'preparing', preparation: 'questionnaire', waitingOn: 'agent' }
    }
    return { status: 'preparing', preparation: 'first-draft', waitingOn: 'agent' }
  }

  /**
   * This is what the agent has to write next for the document of the stage. It is undefined when the
   * document of the stage doesn't wait on the agent.
   */
  agentMove(): PlanningStageMove | undefined {
    const phase = this.phase()
    if (phase?.status !== 'preparing' || phase.waitingOn !== 'agent') {
      return undefined
    }
    switch (phase.preparation) {
      case 'questionnaire':
        return this.stageQuestions() === undefined ? 'opening round' : 'follow-up round'
      case 'first-draft':
        return 'draft'
      case 'github-issues':
        return undefined
    }
  }

  private stageQuestions(): PlanningStageQuestions | undefined {
    return this.questions.find((candidate) => candidate.stage === this.stage)
  }

  /** This is the deliverable whose GitHub issue the agent has to write next. */
  deliverableForNextIssue(): PlannedDeliverable | undefined {
    const phase = this.phase()
    return phase?.status === 'preparing' && phase.preparation === 'github-issues'
      ? this.deliverablesWithoutIssue()[0]
      : undefined
  }

  /** The deliverables of the delivery plan that have no GitHub issue yet, in the plan's order. */
  deliverablesWithoutIssue(): readonly PlannedDeliverable[] {
    return this.deliveryPlan().deliverablesWithoutIssue()
  }

  private deliveryPlan(): DeliveryPlan {
    const delivery = this.documents.find((document) => document.docType === 'delivery')
    return DeliveryPlan.fromMarkdown(delivery === undefined ? '' : delivery.toSnapshot().markdown)
  }

  private requireDeliverables(): void {
    const plan = this.deliveryPlan()
    const milestones = plan.milestones()
    if (milestones.every((milestone) => milestone.deliverables.length === 0)) {
      throw new InvalidStageTransitionError(
        'Cannot approve a delivery plan without deliverables. Write each one under a milestone heading, for example "### M1: Foundation" and then "#### D1.1: Save an order".',
      )
    }
    const repeatedCode = plan.repeatedDeliverableCode()
    if (repeatedCode !== undefined) {
      throw new InvalidStageTransitionError(
        `Cannot approve a delivery plan in which two deliverables have the code ${repeatedCode}. Each deliverable gets its own GitHub issue, so give each one its own code.`,
      )
    }
  }

  requireDrafting(): void {
    const phase = this.phase()
    if (phase?.status === 'drafting') {
      if (this.documentType() === 'delivery') {
        this.requireDeliverables()
      }
      return
    }
    if (phase?.preparation === 'github-issues') {
      const codes = this.deliverablesWithoutIssue().map((deliverable) => deliverable.code)
      throw new InvalidStageTransitionError(
        `Cannot finish stage '${this.stage}' while these deliverables have no GitHub issue: ${codes.join(', ')}.`,
      )
    }
    throw new InvalidStageTransitionError(
      `Cannot approve the draft of stage '${this.stage}' before its drafting phase.`,
    )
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
