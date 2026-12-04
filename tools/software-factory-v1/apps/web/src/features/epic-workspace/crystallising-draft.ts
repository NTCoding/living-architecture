import type {
  PlanningDocumentSnapshot,
  PlanningPreparation,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { resolveAgentPreparing } from './agent-preparing'
import { planningDocumentLabel } from './planning-document-labels'
import { agentPhaseLabel } from './stage-phase-label'

interface HeadingScan {
  readonly insideCodeFence: boolean
  readonly titles: readonly string[]
}

interface CrystallisingDraftInput {
  readonly row: PlanningStageRailRow | undefined
  readonly activeDocument: PlanningDocumentSnapshot | undefined
}

const MAX_SECTION_TITLES = 4
const CODE_FENCE_MARKER = '```'
const SECTION_HEADING_MARKER = /^#{2,3}[ \t]+/

const PREPARING_SUB_LABELS: Readonly<Record<PlanningPreparation, string>> = {
  questionnaire: 'Composing your questions',
  'first-draft': 'Composing the first draft',
}

const PREPARING_MESSAGES: Readonly<Record<PlanningPreparation, string>> = {
  questionnaire:
    'The agent is composing your questions. You can leave this page; they will be here when you come back.',
  'first-draft':
    'The agent is writing the draft. You can leave this page; the draft will be here when you come back.',
}

function readSectionTitle(trimmed: string): string | undefined {
  if (!SECTION_HEADING_MARKER.test(trimmed)) {
    return undefined
  }
  return trimmed.replace(SECTION_HEADING_MARKER, '').trim()
}

function scanHeading(scan: HeadingScan, line: string): HeadingScan {
  const trimmed = line.trim()
  if (trimmed.startsWith(CODE_FENCE_MARKER)) {
    return { insideCodeFence: !scan.insideCodeFence, titles: scan.titles }
  }
  const title = scan.insideCodeFence ? undefined : readSectionTitle(trimmed)
  if (title === undefined) {
    return scan
  }
  return { insideCodeFence: scan.insideCodeFence, titles: [...scan.titles, title] }
}

function sectionTitlesOf(markdown: string | undefined): readonly string[] {
  if (markdown === undefined) {
    return []
  }
  const scan = markdown
    .split('\n')
    .reduce<HeadingScan>(scanHeading, { insideCodeFence: false, titles: [] })
  const unique = scan.titles.filter((title, index) => scan.titles.indexOf(title) === index)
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
  const signalLabel = agentPhaseLabel(preparing)
  return {
    heading: input.activeDocument?.title ?? asHeading(planningDocumentLabel(documentType)),
    subLabel: PREPARING_SUB_LABELS[preparing.preparation],
    // The capsule over the card names the stage's phase in the same word the strip and the rail
    // use, so the three of them cannot say the agent is drafting while the stage says preparing.
    signalLabel,
    sectionTitles: sectionTitlesOf(input.activeDocument?.markdown),
    message: PREPARING_MESSAGES[preparing.preparation],
  }
}
