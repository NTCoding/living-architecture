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

describe('resolveCrystallisingDraft', () => {
  it('describes that the agent writes your questions, without the sections of the document', () => {
    const draft = resolveCrystallisingDraft({
      row: AGENT_WRITING_ANSWERS,
      activeDocument: ARCHITECTURE_DOCUMENT,
    })

    expect(draft).toStrictEqual({
      heading: 'Architecture',
      sectionTitles: [],
      message: 'The agent is writing your questions',
      waitingWork: 'The agent writes your questions next.',
    })
  })

  it('describes that the agent writes the draft while it prepares the first draft', () => {
    const draft = resolveCrystallisingDraft({
      row: AGENT_WRITING_FIRST_DRAFT,
      activeDocument: undefined,
    })

    expect(draft).toStrictEqual({
      heading: 'Architecture',
      sectionTitles: [],
      message: 'The agent is writing the draft',
      waitingWork: 'The agent writes the draft next.',
    })
  })

  it('returns the first 4 section titles of the document that the agent writes again', () => {
    const draft = resolveCrystallisingDraft({
      row: AGENT_WRITING_FIRST_DRAFT,
      activeDocument: ARCHITECTURE_DOCUMENT,
    })

    expect(draft?.sectionTitles).toStrictEqual([
      'Scope',
      'Ownership and boundaries',
      'Confirmations',
      'Consequences',
    ])
  })

  it('returns undefined while the questionnaire waits for the reader', () => {
    const draft = resolveCrystallisingDraft({
      row: railRow('current', {
        status: 'preparing',
        preparation: 'questionnaire',
        waitingOn: 'you',
      }),
      activeDocument: ARCHITECTURE_DOCUMENT,
    })

    expect(draft).toBeUndefined()
  })

  it('returns undefined once the draft is written', () => {
    const draft = resolveCrystallisingDraft({
      row: railRow('current', { status: 'drafting' }),
      activeDocument: ARCHITECTURE_DOCUMENT,
    })

    expect(draft).toBeUndefined()
  })

  it.each(['complete', 'locked'] as const)('returns undefined on a %s stage', (state) => {
    const draft = resolveCrystallisingDraft({
      row: railRow(state, {
        status: 'preparing',
        preparation: 'first-draft',
        waitingOn: 'agent',
      }),
      activeDocument: ARCHITECTURE_DOCUMENT,
    })

    expect(draft).toBeUndefined()
  })

  it('returns undefined when no stage is selected', () => {
    const draft = resolveCrystallisingDraft({
      row: undefined,
      activeDocument: ARCHITECTURE_DOCUMENT,
    })

    expect(draft).toBeUndefined()
  })

  it('returns undefined on a stage that writes no document', () => {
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

  it('leaves a heading inside a code sample out of the section titles', () => {
    const draft = resolveCrystallisingDraft({
      row: AGENT_WRITING_FIRST_DRAFT,
      activeDocument: {
        ...ARCHITECTURE_DOCUMENT,
        markdown: '## Scope\n\n```md\n## Not a section, a code sample\n```',
      },
    })

    expect(draft?.sectionTitles).toStrictEqual(['Scope'])
  })

  it('leaves a heading that has no words out of the section titles', () => {
    const draft = resolveCrystallisingDraft({
      row: AGENT_WRITING_FIRST_DRAFT,
      activeDocument: {
        ...ARCHITECTURE_DOCUMENT,
        markdown: '# Title only\n\n##\n\n##   \n\n## One real section',
      },
    })

    expect(draft?.sectionTitles).toStrictEqual(['One real section'])
  })

  it('returns no section titles while the document is empty', () => {
    const draft = resolveCrystallisingDraft({
      row: AGENT_WRITING_FIRST_DRAFT,
      activeDocument: { ...ARCHITECTURE_DOCUMENT, markdown: '' },
    })

    expect(draft?.sectionTitles).toStrictEqual([])
  })
})
