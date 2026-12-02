import { describe, expect, it } from 'vitest'
import {
  AGENT_EDIT_KINDS,
  ARCHIVE_STATES,
  DOCUMENT_STATUSES,
  EpicCode,
  EpicSlug,
  InvalidPlanningIdentifierError,
  PLANNING_AUTHOR_ROLES,
  PLANNING_DOCUMENT_TYPES,
  PLANNING_STAGES,
  THREAD_ANCHOR_STATES,
  THREAD_STATUSES,
  parseAgentEditNoticeSnapshot,
  parseCommentThreadSnapshot,
  parseEpicSnapshot,
  parseEpicSummary,
  parsePlanningDocumentSnapshot,
  parsePlanningStageRailRow,
  parseTextPassageAnchor,
} from '../index'

describe('planning published-language', () => {
  it('exposes closed planning enumerations', () => {
    expect(PLANNING_STAGES).toStrictEqual([
      'problem-definition',
      'solution-exploration',
      'prd',
      'architecture',
      'dogfooding',
      'delivery-planning',
      'task-creation',
      'planning-complete',
    ])
    expect(PLANNING_DOCUMENT_TYPES).toHaveLength(6)
    expect(ARCHIVE_STATES).toStrictEqual(['active', 'shipped'])
    expect(DOCUMENT_STATUSES).toStrictEqual(['draft', 'approved', 'missing'])
  })

  it('exposes closed thread and edit enumerations', () => {
    expect(THREAD_ANCHOR_STATES).toStrictEqual(['attached', 'detached'])
    expect(THREAD_STATUSES).toStrictEqual(['open', 'resolved'])
    expect(AGENT_EDIT_KINDS).toStrictEqual(['applied', 'proposed'])
    expect(PLANNING_AUTHOR_ROLES).toStrictEqual(['human', 'agent'])
  })

  it('parses and derives valid EpicSlug values', () => {
    const parsed = EpicSlug.parse('  software-factory-ux  ')
    const derived = EpicSlug.fromTitle('Software Factory UX (v1)!')

    expect(parsed.toString()).toBe('software-factory-ux')
    expect(derived.toString()).toBe('software-factory-ux-v1')
  })

  it('rejects invalid EpicSlug values', () => {
    expect(() => EpicSlug.parse('Not Valid')).toThrow(InvalidPlanningIdentifierError)
    expect(() => EpicSlug.parse('Not Valid')).toThrow('Invalid epic slug')
    expect(() => EpicSlug.fromTitle('   ---   ')).toThrow(InvalidPlanningIdentifierError)
    expect(() => EpicSlug.fromTitle('   ---   ')).toThrow('Cannot derive an epic slug')
  })

  it('parses and creates valid EpicCode values', () => {
    const parsed = EpicCode.parse(' ep-15 ')
    const created = EpicCode.fromNumber(15)

    expect(parsed.toString()).toBe('EP-15')
    expect(created.toString()).toBe('EP-15')
  })

  it('rejects invalid EpicCode values', () => {
    expect(() => EpicCode.parse('EPIC-15')).toThrow('Invalid epic code')
    expect(() => EpicCode.fromNumber(0)).toThrow('positive integer')
    expect(() => EpicCode.fromNumber(1.5)).toThrow('positive integer')
  })

  it('parses valid text passage anchors and rejects empty quotes', () => {
    const valid = parseTextPassageAnchor({
      quote: 'refractive frosted glass',
      prefix: 'paired with ',
      suffix: ' panels',
      headingPath: '2. Product Decision',
    })
    const invalid = parseTextPassageAnchor({
      quote: '',
      prefix: '',
      suffix: '',
      headingPath: '2. Product Decision',
    })

    expect(valid.success).toBe(true)
    expect(invalid.success).toBe(false)
  })

  it('parses valid thread, agent edit, document, epic snapshot, and summary', () => {
    const thread = parseCommentThreadSnapshot({
      id: 't-01',
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      anchor: {
        quote: 'refractive frosted glass',
        prefix: 'paired with ',
        suffix: ' panels',
        headingPath: '2. Product Decision',
      },
      anchorState: 'attached',
      status: 'open',
      messages: [
        {
          id: 'm-01',
          author: 'human',
          body: 'Confirmed direction.',
          createdAt: '2026-11-28T10:00:00.000Z',
        },
      ],
      createdAt: '2026-11-28T10:00:00.000Z',
      updatedAt: '2026-11-28T10:05:00.000Z',
    })
    const edit = parseAgentEditNoticeSnapshot({
      id: 'e-01',
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      kind: 'applied',
      summary: 'Locked in uniform 5px corners.',
      createdAt: '2026-11-28T10:06:00.000Z',
      acknowledged: false,
    })
    const doc = parsePlanningDocumentSnapshot({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      title: 'PRD',
      markdown: '# PRD',
      revision: 'abc123',
      status: 'draft',
      updatedAt: '2026-11-28T10:06:00.000Z',
    })
    const epic = parseEpicSnapshot({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Living CAD workspace.',
      stage: 'prd',
      archiveState: 'active',
      githubMilestone: 'software-factory-ux',
      githubIssueNumbers: [501, 502],
      updatedAt: '2026-11-28T10:06:00.000Z',
    })

    expect(thread.success).toBe(true)
    expect(edit.success).toBe(true)
    expect(doc.success).toBe(true)
    expect(epic.success).toBe(true)
  })

  it('parses EpicSummary and formats Zod validation issues cleanly', () => {
    const summary = parseEpicSummary({
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Living CAD workspace.',
      stage: 'prd',
      archiveState: 'active',
      openThreadCount: 2,
      unreadAgentEditCount: 1,
      activeDocType: 'prd',
      githubIssueNumbers: [],
      updatedAt: '2026-11-28T10:06:00.000Z',
    })
    const badSummary = parseEpicSummary({ slug: 'BAD SLUG' })

    expect(summary.success).toBe(true)
    expect(badSummary.success).toBe(false)
  })

  it('parses a stage rail row and rejects an unknown stage state', () => {
    const row = parsePlanningStageRailRow({
      stage: 'prd',
      ordinal: 3,
      label: 'PRD',
      agentWork: 'Writes the PRD from the two approved artefacts.',
      state: 'current',
      documentType: 'prd',
      phase: { status: 'drafting' },
    })
    const rejected = parsePlanningStageRailRow({
      stage: 'prd',
      ordinal: 3,
      label: 'PRD',
      agentWork: 'Writes the PRD from the two approved artefacts.',
      state: 'almost-done',
      documentType: 'prd',
      phase: { status: 'drafting' },
    })

    expect(row.success && row.data.ordinal).toBe(3)
    expect(row.success && row.data.phase?.status).toBe('drafting')
    expect(rejected.success).toBe(false)
  })

  it('parses every preparing phase and rejects a first draft that waits on you', () => {
    const questionnaire = parsePlanningStageRailRow({
      stage: 'problem-definition',
      ordinal: 1,
      label: 'Problem definition',
      agentWork: 'Interviews you.',
      state: 'current',
      documentType: 'problem-definition',
      phase: { status: 'preparing', preparation: 'questionnaire', waitingOn: 'you' },
    })
    const answersSent = parsePlanningStageRailRow({
      stage: 'problem-definition',
      ordinal: 1,
      label: 'Problem definition',
      agentWork: 'Interviews you.',
      state: 'current',
      documentType: 'problem-definition',
      phase: { status: 'preparing', preparation: 'questionnaire', waitingOn: 'agent' },
    })
    const firstDraft = parsePlanningStageRailRow({
      stage: 'problem-definition',
      ordinal: 1,
      label: 'Problem definition',
      agentWork: 'Interviews you.',
      state: 'current',
      documentType: 'problem-definition',
      phase: { status: 'preparing', preparation: 'first-draft', waitingOn: 'agent' },
    })
    const impossibleFirstDraft = parsePlanningStageRailRow({
      stage: 'problem-definition',
      ordinal: 1,
      label: 'Problem definition',
      agentWork: 'Interviews you.',
      state: 'current',
      documentType: 'problem-definition',
      phase: { status: 'preparing', preparation: 'first-draft', waitingOn: 'you' },
    })

    expect(questionnaire.success).toBe(true)
    expect(answersSent.success).toBe(true)
    expect(firstDraft.success).toBe(true)
    expect(impossibleFirstDraft.success).toBe(false)
  })

  it('parses a stage rail row that produces no document', () => {
    const row = parsePlanningStageRailRow({
      stage: 'planning-complete',
      ordinal: 8,
      label: 'Planning complete',
      agentWork: 'Nothing.',
      state: 'current',
    })

    expect(row.success).toBe(true)
    expect(row.success && row.data.documentType).toBeUndefined()
    expect(row.success && row.data.phase).toBeUndefined()
  })
})
