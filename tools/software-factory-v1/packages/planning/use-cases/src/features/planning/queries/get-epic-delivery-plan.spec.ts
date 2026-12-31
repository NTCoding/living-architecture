import type {
  EpicSnapshot,
  PlanningDocumentSnapshot,
} from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import {
  EpicWorkspaceLoader,
  GetEpicDeliveryPlan,
  InMemoryPlanningStorageClient,
} from '../../../index'

const EPIC: EpicSnapshot = {
  slug: 'role-cache-engine',
  code: 'EP-19',
  title: 'Role Cache Engine',
  summary: 'Speeds up incremental AST checks.',
  stage: 'task-creation',
  archiveState: 'active',
  githubIssueNumbers: [501],
  updatedAt: '2026-11-29T10:00:00.000Z',
}

const DELIVERY_PLAN: PlanningDocumentSnapshot = {
  epicSlug: EPIC.slug,
  docType: 'delivery',
  title: 'Delivery Plan',
  markdown: '# Plan\n\n### M1: Foundation\n\n#### D1.1: Build the store (#501)\n',
  revision: 'rev-1',
  status: 'approved',
  updatedAt: '2026-11-29T10:00:00.000Z',
}

function deliveryPlanOf(input: {
  readonly epic: EpicSnapshot
  readonly documents: readonly PlanningDocumentSnapshot[]
}) {
  const storage = new InMemoryPlanningStorageClient({
    epics: [input.epic],
    documents: input.documents,
    threads: [],
    agentEdits: [],
    questions: [],
    agentRequests: {},
  })
  return new GetEpicDeliveryPlan(new EpicWorkspaceLoader(storage)).execute({
    epicSlug: EPIC.slug,
  })
}

describe('GetEpicDeliveryPlan', () => {
  it('returns the milestones of the delivery plan', async () => {
    const plan = await deliveryPlanOf({ epic: EPIC, documents: [DELIVERY_PLAN] })

    expect(plan.plannedMilestones).toMatchObject([
      { code: 'M1', deliverables: [{ code: 'D1.1', issueNumber: 501 }] },
    ])
  })

  it('returns the GitHub milestone of the epic', async () => {
    const plan = await deliveryPlanOf({
      epic: { ...EPIC, githubMilestone: 'role-cache' },
      documents: [DELIVERY_PLAN],
    })

    expect(plan.githubMilestone).toBe('role-cache')
  })

  it('returns only the slug and the issue numbers of an epic without a delivery plan', async () => {
    expect(await deliveryPlanOf({ epic: EPIC, documents: [] })).toStrictEqual({
      epicSlug: EPIC.slug,
      githubIssueNumbers: [501],
    })
  })
})
