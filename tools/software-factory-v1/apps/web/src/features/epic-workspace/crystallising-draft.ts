import type {
  PlanningDocumentSnapshot,
  PlanningPreparation,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { resolveAgentPreparing } from './agent-preparing'
import { readDocumentHeadings } from './document-outline'
import { planningDocumentLabel } from './planning-document-labels'
import { agentPhaseLabel } from './stage-phase-label'

interface CrystallisingDraftInput {
  readonly row: PlanningStageRailRow | undefined
  readonly activeDocument: PlanningDocumentSnapshot | undefined
}

const MAX_SECTION_TITLES = 4
const SECTION_TITLE_LEVELS: readonly number[] = [2, 3]

type DocumentPreparation = Exclude<PlanningPreparation, 'github-issues'>

const PREPARING_SUB_LABELS: Readonly<Record<DocumentPreparation, string>> = {
  questionnaire: 'Composing your questions',
  'first-draft': 'Composing the first draft',
}

const PREPARING_MESSAGES: Readonly<Record<DocumentPreparation, string>> = {
  questionnaire: 'The agent is composing your questions.',
  'first-draft': 'The agent is writing the draft.',
}

const WAITING_WORK: Readonly<Record<DocumentPreparation, string>> = {
  questionnaire: 'The agent writes your questions next.',
  'first-draft': 'The agent writes the draft next.',
}

function sectionTitlesOf(markdown: string | undefined): readonly string[] {
  const titles = readDocumentHeadings(markdown)
    .filter((heading) => SECTION_TITLE_LEVELS.includes(heading.level))
    .map((heading) => heading.title)
  const unique = titles.filter((title, index) => titles.indexOf(title) === index)
  return unique.slice(0, MAX_SECTION_TITLES)
}

function asHeading(documentLabel: string): string {
  return `${documentLabel.charAt(0).toUpperCase()}${documentLabel.slice(1)}`
}

/** @riviere-role ui-state-hook */
export interface CrystallisingDraft {
  readonly heading: string
  readonly subLabel: string
  readonly signalLabel: string
  readonly sectionTitles: readonly string[]
  readonly message: string
  /** Shown in place of the message while no agent is connected. */
  readonly waitingWork: string
}

/** @riviere-role ui-state-hook */
export function resolveCrystallisingDraft(
  input: CrystallisingDraftInput,
): CrystallisingDraft | undefined {
  const preparing = resolveAgentPreparing(input.row)
  const documentType = input.row?.documentType
  if (preparing === undefined || documentType === undefined) {
    return undefined
  }
  if (preparing.preparation === 'github-issues') {
    return undefined
  }
  const signalLabel = agentPhaseLabel(preparing)
  return {
    heading: input.activeDocument?.title ?? asHeading(planningDocumentLabel(documentType)),
    subLabel: PREPARING_SUB_LABELS[preparing.preparation],
    // The capsule over the card names the stage's phase in the same word the strip and the rail
    // use, so the three of them cannot say the agent is drafting while the stage says preparing.
    signalLabel,
    sectionTitles: sectionTitlesOf(input.activeDocument?.markdown),
    message: PREPARING_MESSAGES[preparing.preparation],
    waitingWork: WAITING_WORK[preparing.preparation],
  }
}
