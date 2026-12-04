import type {
  PlanningDocumentSnapshot,
  PlanningStagePhase,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { resolveCrystallisingDraft } from './crystallising-draft'

const ARCHITECTURE_MARKDOWN = [
  '# Technical Architecture: Éclair Filters',
  '',
  'Interactive flow filtering and subdomain slicing inside Éclair.',
  '',
  '## Scope',
  '',
  'Filter the flow graph without re-extraction.',
  '',
  '### Ownership and boundaries',
  '',
  '```md',
  '## Not a section, a code sample',
  '```',
  '',
  '## Scope',
  '',
  '## Confirmations',
  '',
  '## Consequences',
].join('\n')

const ARCHITECTURE_DOCUMENT: PlanningDocumentSnapshot = {
  epicSlug: 'eclair-filters',
  docType: 'architecture',
  title: 'Technical Architecture',
  markdown: ARCHITECTURE_MARKDOWN,
  revision: 'revision-1',
  status: 'draft',
  updatedAt: '2026-11-27T14:20:00.000Z',
}

function railRow(
  state: PlanningStageRailRow['state'],
  phase: PlanningStagePhase | undefined,
): PlanningStageRailRow {
  return {
    stage: 'architecture',
    ordinal: 4,
    label: 'Architecture',
    agentWork: 'Checks feasibility, names the ownership and boundaries, designs the components.',
    state,
    documentType: 'architecture',
    phase,
  }
}

const AGENT_WRITING_ANSWERS = railRow('current', {
  status: 'preparing',
  preparation: 'questionnaire',
  waitingOn: 'agent',
})

const AGENT_WRITING_FIRST_DRAFT = railRow('current', {
  status: 'preparing',
  preparation: 'first-draft',
  waitingOn: 'agent',
})

describe('crystallising draft', () => {
  it('shows the sheet while the agent prepares the questions a stage opens on', () => {
    const draft = resolveCrystallisingDraft({
      row: AGENT_WRITING_ANSWERS,
      activeDocument: ARCHITECTURE_DOCUMENT,
    })

    expect(draft).toStrictEqual({
      heading: 'Technical Architecture',
      subLabel: 'Composing your questions',
      signalLabel: 'PREPARING',
      sectionTitles: ['Scope', 'Ownership and boundaries', 'Confirmations', 'Consequences'],
      message:
        'The agent is composing your questions. You can leave this page; they will be here when you come back.',
    })
  })

  it('shows the sheet with an honest empty outline while the agent writes the first draft', () => {
    const draft = resolveCrystallisingDraft({
      row: AGENT_WRITING_FIRST_DRAFT,
      activeDocument: undefined,
    })

    expect(draft).toStrictEqual({
      heading: 'Architecture',
      subLabel: 'Composing the first draft',
      signalLabel: 'DRAFTING',
      sectionTitles: [],
      message:
        'The agent is writing the draft. You can leave this page; the draft will be here when you come back.',
    })
  })

  it('stays off the screen while it waits on you, while drafting, and off every other stage state', () => {
    const drafts = [
      resolveCrystallisingDraft({
        row: railRow('current', {
          status: 'preparing',
          preparation: 'questionnaire',
          waitingOn: 'you',
        }),
        activeDocument: ARCHITECTURE_DOCUMENT,
      }),
      resolveCrystallisingDraft({
        row: railRow('current', { status: 'drafting' }),
        activeDocument: ARCHITECTURE_DOCUMENT,
      }),
      resolveCrystallisingDraft({
        row: railRow('complete', {
          status: 'preparing',
          preparation: 'first-draft',
          waitingOn: 'agent',
        }),
        activeDocument: ARCHITECTURE_DOCUMENT,
      }),
      resolveCrystallisingDraft({
        row: railRow('locked', {
          status: 'preparing',
          preparation: 'first-draft',
          waitingOn: 'agent',
        }),
        activeDocument: ARCHITECTURE_DOCUMENT,
      }),
      resolveCrystallisingDraft({ row: undefined, activeDocument: ARCHITECTURE_DOCUMENT }),
    ]

    expect(drafts).toStrictEqual([undefined, undefined, undefined, undefined, undefined])
  })

  it('stays off the screen on a stage that writes no document', () => {
    const draft = resolveCrystallisingDraft({
      row: {
        stage: 'task-creation',
        ordinal: 7,
        label: 'Task creation',
        agentWork: 'Creates the GitHub milestone and one issue per deliverable.',
        state: 'current',
        phase: { status: 'preparing', preparation: 'first-draft', waitingOn: 'agent' },
      },
      activeDocument: undefined,
    })

    expect(draft).toBeUndefined()
  })

  it('reads section titles from the real artefact and ignores headings inside a code fence', () => {
    const draft = resolveCrystallisingDraft({
      row: AGENT_WRITING_ANSWERS,
      activeDocument: {
        ...ARCHITECTURE_DOCUMENT,
        markdown: '# Title only\n\n##\n\n##   \n\n## One real section',
      },
    })

    expect(draft?.sectionTitles).toStrictEqual(['One real section'])
  })

  it('reads section titles as an empty outline when the artefact has no markdown yet', () => {
    const draft = resolveCrystallisingDraft({
      row: AGENT_WRITING_ANSWERS,
      activeDocument: { ...ARCHITECTURE_DOCUMENT, markdown: '' },
    })

    expect(draft?.sectionTitles).toStrictEqual([])
  })
})
