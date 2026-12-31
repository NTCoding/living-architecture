import { Epic, PlanningDocument } from '@software-factory/planning-domain-model'
import { describe, expect, it } from 'vitest'
import {
  EpicNotFoundError,
  EpicRepository,
  InMemoryPlanningStorageClient,
  RecordDeliverableIssue,
} from '../../../index'

const NOW = '2026-12-31T10:00:00.000Z'

async function epicsWithDeliveryPlan(): Promise<EpicRepository> {
  const epics = new EpicRepository(new InMemoryPlanningStorageClient())
  await epics.saveNew(
    Epic.rehydrate({
      epic: {
        slug: 'role-cache',
        code: 'EP-90',
        title: 'Role cache',
        summary: 'Remembers what was checked.',
        stage: 'task-creation',
        archiveState: 'active',
        githubIssueNumbers: [],
        updatedAt: NOW,
      },
      documents: [
        PlanningDocument.fromMarkdown({
          epicSlug: 'role-cache',
          docType: 'delivery',
          markdown: '### M1: Foundation\n\n#### D1.1: Build the store\n',
          status: 'approved',
          updatedAt: NOW,
        }).toSnapshot(),
      ],
      threads: [],
      agentEdits: [],
      questions: [],
      agentRequests: [],
      loadedRevision: 'rev-1',
    }),
  )
  return epics
}

describe('RecordDeliverableIssue', () => {
  it('saves the issue number in the delivery plan and on the epic', async () => {
    const epics = await epicsWithDeliveryPlan()

    const { epic } = await new RecordDeliverableIssue(epics).execute({
      epicSlug: 'role-cache',
      deliverableCode: 'D1.1',
      issueNumber: 501,
      githubMilestone: 'role-cache',
      nowIso: NOW,
    })

    const reloaded = await epics.loadBySlug('role-cache')
    expect(epic.githubIssueNumbers).toStrictEqual([501])
    expect(
      reloaded.toDocumentSnapshots().find((document) => document.docType === 'delivery')?.markdown,
    ).toContain('#### D1.1: Build the store (#501)')
  })

  it('refuses an epic that does not exist', async () => {
    const epics = new EpicRepository(new InMemoryPlanningStorageClient())

    await expect(
      new RecordDeliverableIssue(epics).execute({
        epicSlug: 'nobody-planned-this',
        deliverableCode: 'D1.1',
        issueNumber: 501,
        githubMilestone: 'nobody-planned-this',
        nowIso: NOW,
      }),
    ).rejects.toThrow(EpicNotFoundError)
  })
})
