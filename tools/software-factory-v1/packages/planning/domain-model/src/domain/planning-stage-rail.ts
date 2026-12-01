import {
  PLANNING_STAGES,
  type DocumentStatus,
  type PlanningDocumentType,
  type PlanningStage,
  type PlanningStageDefinition,
  type PlanningStageRailRow,
  type PlanningStageWait,
} from '@software-factory/planning-published-language'

interface PlanningStageRailInput {
  readonly stage: PlanningStage
  readonly documentStatuses: Readonly<Partial<Record<PlanningDocumentType, DocumentStatus>>>
  readonly unansweredQuestionCount: number
}

const RETURN_TO_PRD_DRAFTING: readonly PlanningStage[] = [
  'problem-definition',
  'solution-exploration',
  'prd-drafting',
]

function definePlanningStage(stage: PlanningStage): PlanningStageDefinition {
  switch (stage) {
    case 'problem-definition':
      return {
        stage,
        ordinal: 1,
        label: 'Problem definition',
        agentWork:
          'Interviews you about who has the problem, what it is, where and when it happens, and why it matters, then writes the problem definition from your approved answers.',
        humanGate: 'conversation-and-approval',
        produces: 'problem-definition',
        returnsTo: [],
      }
    case 'solution-exploration':
      return {
        stage,
        ordinal: 2,
        label: 'Solution exploration',
        agentWork:
          'Explores the options against the four product risks and records the concept you select.',
        humanGate: 'conversation-and-approval',
        produces: 'solution-exploration',
        returnsTo: [],
      }
    case 'prd-drafting':
      return {
        stage,
        ordinal: 3,
        label: 'PRD drafting',
        agentWork: 'Writes the PRD from the two approved artefacts.',
        humanGate: 'conversation',
        produces: 'prd',
        returnsTo: [],
      }
    case 'prd-approval':
      return {
        stage,
        ordinal: 4,
        label: 'PRD approval',
        agentWork: 'Re-runs the PRD approval checks and either advances the epic or sends it back.',
        humanGate: 'approval',
        produces: 'prd',
        returnsTo: RETURN_TO_PRD_DRAFTING,
      }
    case 'architecture-drafting':
      return {
        stage,
        ordinal: 5,
        label: 'Architecture drafting',
        agentWork:
          'Checks feasibility, names the ownership and boundaries, designs the components and records the confirmations.',
        humanGate: 'conversation',
        produces: 'architecture',
        returnsTo: [],
      }
    case 'architecture-approval':
      return {
        stage,
        ordinal: 6,
        label: 'Architecture approval',
        agentWork:
          'Runs the architecture approval checks and either advances the epic or sends it back.',
        humanGate: 'approval',
        produces: 'architecture',
        returnsTo: RETURN_TO_PRD_DRAFTING,
      }
    case 'dogfooding':
      return {
        stage,
        ordinal: 7,
        label: 'Dogfooding',
        agentWork:
          'Extracts what has to be dogfooded from the approved artefacts and lists the blockers.',
        humanGate: 'conversation-and-approval',
        produces: 'dogfooding',
        returnsTo: [],
      }
    case 'delivery-planning':
      return {
        stage,
        ordinal: 8,
        label: 'Delivery planning',
        agentWork:
          'Breaks the work into milestones and deliverables, each with an outcome name and acceptance criteria.',
        humanGate: 'conversation-and-approval',
        produces: 'delivery',
        returnsTo: [],
      }
    case 'task-creation':
      return {
        stage,
        ordinal: 9,
        label: 'Task creation',
        agentWork: 'Creates the GitHub milestone and one issue per deliverable.',
        humanGate: 'none',
        produces: undefined,
        returnsTo: [],
      }
    case 'planning-complete':
      return {
        stage,
        ordinal: 10,
        label: 'Planning complete',
        agentWork: 'Nothing. Planning is finished and implementation runs per issue.',
        humanGate: 'none',
        produces: undefined,
        returnsTo: [],
      }
  }
}

function resolveWaiting(
  definition: PlanningStageDefinition,
  status: DocumentStatus | undefined,
  unansweredQuestionCount: number,
): PlanningStageWait {
  if (definition.produces === undefined) {
    return { status: 'nothing' }
  }
  const documentType = definition.produces
  if (unansweredQuestionCount > 0) {
    return { status: 'answers', documentType }
  }
  if (status === undefined || status === 'missing') {
    return { status: 'artefact-missing', documentType }
  }
  if (status === 'approved') {
    return { status: 'nothing' }
  }
  if (status === 'draft') {
    return definition.humanGate === 'approval'
      ? { status: 'approval', documentType }
      : { status: 'answers', documentType }
  }
  return definition.humanGate === 'approval'
    ? { status: 'approval', documentType }
    : { status: 'review', documentType }
}

/**
 * @riviere-role domain-service
 * @riviere-role-justification Which stages produce a written artefact is the same for every epic, so no aggregate instance owns it, and a stage workflow is a fixed process rather than a value compared by equality. The command that writes a document needs the answer before the aggregate can retire the questions of those stages.
 */
export function planningStagesProducingDocument(
  documentType: PlanningDocumentType,
): readonly PlanningStage[] {
  return PLANNING_STAGES.filter((stage) => definePlanningStage(stage).produces === documentType)
}

/**
 * @riviere-role domain-service
 * @riviere-role-justification The planning workflow is owned by no aggregate. This projects the epic's stage and its document statuses into the 10 workflow rows, and it must stay derived from the marker rather than stored, so that editing a document cannot leave the rail lying about what the epic is waiting for.
 */
export function buildPlanningStageRail(
  input: PlanningStageRailInput,
): readonly PlanningStageRailRow[] {
  const currentOrdinal = definePlanningStage(input.stage).ordinal
  return PLANNING_STAGES.map((stage) => {
    const definition = definePlanningStage(stage)
    const base = {
      ...definition,
      documentType: definition.produces,
    }
    if (definition.ordinal < currentOrdinal) {
      return { ...base, state: 'complete', waiting: { status: 'nothing' } }
    }
    if (definition.ordinal > currentOrdinal) {
      return { ...base, state: 'locked', waiting: { status: 'nothing' } }
    }
    return {
      ...base,
      state: 'current',
      waiting: resolveWaiting(
        definition,
        definition.produces === undefined ? undefined : input.documentStatuses[definition.produces],
        input.unansweredQuestionCount,
      ),
    }
  })
}
