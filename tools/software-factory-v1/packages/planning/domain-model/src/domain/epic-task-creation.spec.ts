import type {
  AgentRequestSnapshot,
  PlanningStage,
} from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { Epic, InvalidStageTransitionError, PlanningDocument } from '../index'

const NOW = '2026-12-31T10:00:00.000Z'
const TWO_DELIVERABLES = [
  '# Delivery Plan',
  '',
  '### M1: Foundation',
  '',
  '#### D1.1: Build the store',
  '',
  '#### D1.2: Wire the adapter',
].join('\n')

function epicAt(stage: PlanningStage, agentRequests: readonly AgentRequestSnapshot[] = []): Epic {
  return Epic.rehydrate({
    epic: {
      slug: 'role-cache',
      code: 'EP-3',
      title: 'Role cache',
      summary: 'Remembers what was checked.',
      stage,
      archiveState: 'active',
      githubIssueNumbers: [],
      updatedAt: '2026-12-31T09:00:00.000Z',
    },
    documents: [
      PlanningDocument.fromMarkdown({
        epicSlug: 'role-cache',
        docType: 'delivery',
        markdown: TWO_DELIVERABLES,
        status: 'approved',
        updatedAt: '2026-12-31T09:00:00.000Z',
      }).toSnapshot(),
    ],
    threads: [],
    agentEdits: [],
    questions: [],
    agentRequests,
    loadedRevision: 'rev-1',
  })
}

function recordIssue(epic: Epic, deliverableCode: string, issueNumber: number): void {
  epic.recordDeliverableIssue({ deliverableCode, issueNumber, nowIso: NOW })
}

describe('Epic task creation', () => {
  it('writes the issue number beside its deliverable', () => {
    const epic = epicAt('task-creation')

    recordIssue(epic, 'D1.1', 501)

    expect(epic.toDocumentSnapshots()[0]?.markdown).toContain('#### D1.1: Build the store (#501)')
  })

  it('keeps the delivery plan approved after it writes an issue number', () => {
    const epic = epicAt('task-creation')

    recordIssue(epic, 'D1.1', 501)

    expect(epic.toDocumentSnapshots()[0]?.status).toBe('approved')
  })

  it('records its own slug as the GitHub milestone', () => {
    const epic = epicAt('task-creation')

    recordIssue(epic, 'D1.1', 501)

    expect(epic.toSnapshot().githubMilestone).toBe('role-cache')
  })

  it('remembers every issue number', () => {
    const epic = epicAt('task-creation')

    recordIssue(epic, 'D1.1', 501)
    recordIssue(epic, 'D1.2', 502)

    expect(epic.toSnapshot().githubIssueNumbers).toStrictEqual([501, 502])
  })

  it('names the deliverables without an issue when the stage is approved too early', () => {
    const epic = epicAt('task-creation')
    recordIssue(epic, 'D1.1', 501)

    expect(() => epic.approveDraft({ nowIso: NOW })).toThrow(
      "Cannot finish stage 'task-creation' while these deliverables have no GitHub issue: D1.2.",
    )
  })

  it('can be approved once every deliverable has its issue', () => {
    const epic = epicAt('task-creation')
    recordIssue(epic, 'D1.1', 501)
    recordIssue(epic, 'D1.2', 502)

    expect(epic.approveDraft({ nowIso: NOW })).toBe('planning-complete')
  })

  it('ends the request for the stage with the last issue', () => {
    const epic = epicAt('task-creation', [{ job: 'stage-moved', stage: 'task-creation' }])

    recordIssue(epic, 'D1.1', 501)
    const afterTheFirst = epic.toAgentRequestSnapshots()
    recordIssue(epic, 'D1.2', 502)

    expect(afterTheFirst).toHaveLength(1)
    expect(epic.toAgentRequestSnapshots()).toStrictEqual([])
  })

  it('takes no issue number at another stage', () => {
    expect(() => recordIssue(epicAt('delivery-planning'), 'D1.1', 501)).toThrow(
      InvalidStageTransitionError,
    )
  })

  it('asks the agent for the issues of the stage', () => {
    const epic = epicAt('task-creation')

    epic.requestStageWork()

    expect(epic.toAgentRequestSnapshots()).toStrictEqual([
      { job: 'stage-moved', stage: 'task-creation' },
    ])
  })

  it('asks the agent for nothing when every deliverable already has its issue', () => {
    const epic = epicAt('task-creation')
    recordIssue(epic, 'D1.1', 501)
    recordIssue(epic, 'D1.2', 502)

    epic.requestStageWork()

    expect(epic.toAgentRequestSnapshots()).toStrictEqual([])
  })
})
