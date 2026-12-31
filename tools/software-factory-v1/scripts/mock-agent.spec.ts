import { describe, expect, it } from 'vitest'
import {
  EPIC_SLUG,
  ISSUE_SEEDING_DELIVERY_WITH_ISSUES,
  loadWorkspace,
  openedTickets,
  runTheAgentAt,
  seedPlanningCompleteEpic,
} from './__fixtures__/planning-complete-epic'

const NOW_ISO = '2026-12-03T10:00:00.000Z'

const EPICS_WITHOUT_A_WRITTEN_DELIVERY_PLAN = [
  { state: 'has the status missing', seed: { deliveryStatus: 'missing' } },
  { state: 'does not exist', seed: { withoutDeliveryDocument: true } },
] as const

describe('runMockAgentOnce at the end of planning', () => {
  it('opens one issue per deliverable of an epic at planning-complete', async () => {
    const seeded = await seedPlanningCompleteEpic({
      agentRequests: [{ job: 'stage-moved', stage: 'planning-complete' }],
    })

    await runTheAgentAt(seeded, NOW_ISO)

    expect(
      openedTickets(seeded).map(({ number, state, title, milestoneTitle }) => ({
        number,
        state,
        title,
        milestoneTitle,
      })),
    ).toStrictEqual([
      {
        number: seeded.highestCanonicalIssueNumber + 1,
        state: 'open',
        title: 'D1.1: Build the store',
        milestoneTitle: EPIC_SLUG,
      },
      {
        number: seeded.highestCanonicalIssueNumber + 2,
        state: 'open',
        title: 'D1.2: Wire the adapter',
        milestoneTitle: EPIC_SLUG,
      },
    ])
  })

  it('returns one line that states how many issues it created', async () => {
    const seeded = await seedPlanningCompleteEpic({
      agentRequests: [
        { job: 'stage-moved', stage: 'task-creation' },
        { job: 'stage-moved', stage: 'planning-complete' },
      ],
    })

    expect(await runTheAgentAt(seeded, NOW_ISO)).toStrictEqual([
      `created 2 issues for ${EPIC_SLUG}`,
    ])
  })

  it('writes the number of each issue into the heading of its deliverable', async () => {
    const seeded = await seedPlanningCompleteEpic()

    await runTheAgentAt(seeded, NOW_ISO)

    const { documents } = await loadWorkspace(seeded.storage)
    const deliveryPlan = documents.find((document) => document.docType === 'delivery')
    expect(deliveryPlan?.markdown).toContain(
      `#### D1.1: Build the store (#${String(seeded.highestCanonicalIssueNumber + 1)})`,
    )
    expect(deliveryPlan?.markdown).toContain(
      `#### D1.2: Wire the adapter (#${String(seeded.highestCanonicalIssueNumber + 2)})`,
    )
  })

  it('records the GitHub milestone and the issue numbers on the epic', async () => {
    const seeded = await seedPlanningCompleteEpic()

    await runTheAgentAt(seeded, NOW_ISO)

    const { epic } = await loadWorkspace(seeded.storage)
    expect(epic.githubMilestone).toBe(EPIC_SLUG)
    expect(epic.githubIssueNumbers).toStrictEqual([
      seeded.highestCanonicalIssueNumber + 1,
      seeded.highestCanonicalIssueNumber + 2,
    ])
  })

  it('returns no move on a second run', async () => {
    const seeded = await seedPlanningCompleteEpic()
    await runTheAgentAt(seeded, NOW_ISO)

    expect(await runTheAgentAt(seeded, '2026-12-03T10:01:00.000Z')).toStrictEqual([])
  })

  it('opens no issue twice on a second run', async () => {
    const seeded = await seedPlanningCompleteEpic()
    await runTheAgentAt(seeded, NOW_ISO)

    await runTheAgentAt(seeded, '2026-12-03T10:01:00.000Z')

    expect(openedTickets(seeded)).toHaveLength(2)
  })

  it('completes the requests about task-creation and planning-complete', async () => {
    const seeded = await seedPlanningCompleteEpic({
      agentRequests: [
        { job: 'stage-moved', stage: 'task-creation' },
        { job: 'stage-moved', stage: 'planning-complete' },
      ],
    })

    await runTheAgentAt(seeded, NOW_ISO)

    expect((await loadWorkspace(seeded.storage)).agentRequests).toStrictEqual([])
  })

  it('keeps the requests about delivery-planning', async () => {
    const seeded = await seedPlanningCompleteEpic({
      agentRequests: [
        { job: 'agent-notified', stage: 'delivery-planning' },
        { job: 'stage-moved', stage: 'delivery-planning' },
        { job: 'stage-moved', stage: 'task-creation' },
      ],
    })

    await runTheAgentAt(seeded, NOW_ISO)

    expect((await loadWorkspace(seeded.storage)).agentRequests).toStrictEqual([
      { job: 'agent-notified', stage: 'delivery-planning' },
      { job: 'stage-moved', stage: 'delivery-planning' },
    ])
  })
})

describe('runMockAgentOnce for a delivery plan whose deliverables all have an issue', () => {
  it('returns a line that says every deliverable is already an issue', async () => {
    const seeded = await seedPlanningCompleteEpic({
      agentRequests: [{ job: 'stage-moved', stage: 'task-creation' }],
      deliveryMarkdown: ISSUE_SEEDING_DELIVERY_WITH_ISSUES,
    })

    expect(await runTheAgentAt(seeded, NOW_ISO)).toStrictEqual([
      `listed the deliveries of ${EPIC_SLUG}, every one of them already an issue`,
    ])
  })

  it('opens no issue', async () => {
    const seeded = await seedPlanningCompleteEpic({
      agentRequests: [{ job: 'stage-moved', stage: 'task-creation' }],
      deliveryMarkdown: ISSUE_SEEDING_DELIVERY_WITH_ISSUES,
    })

    await runTheAgentAt(seeded, NOW_ISO)

    expect(openedTickets(seeded)).toStrictEqual([])
  })

  it('completes the request about task-creation', async () => {
    const seeded = await seedPlanningCompleteEpic({
      agentRequests: [{ job: 'stage-moved', stage: 'task-creation' }],
      deliveryMarkdown: ISSUE_SEEDING_DELIVERY_WITH_ISSUES,
    })

    await runTheAgentAt(seeded, NOW_ISO)

    expect((await loadWorkspace(seeded.storage)).agentRequests).toStrictEqual([])
  })
})

describe('runMockAgentOnce without a written delivery plan', () => {
  it.each(EPICS_WITHOUT_A_WRITTEN_DELIVERY_PLAN)(
    'returns no move when the delivery plan $state',
    async ({ seed }) => {
      const seeded = await seedPlanningCompleteEpic({
        ...seed,
        agentRequests: [{ job: 'stage-moved', stage: 'task-creation' }],
      })

      expect(await runTheAgentAt(seeded, NOW_ISO)).toStrictEqual([])
    },
  )

  it.each(EPICS_WITHOUT_A_WRITTEN_DELIVERY_PLAN)(
    'keeps the request about task-creation when the delivery plan $state',
    async ({ seed }) => {
      const seeded = await seedPlanningCompleteEpic({
        ...seed,
        agentRequests: [{ job: 'stage-moved', stage: 'task-creation' }],
      })

      await runTheAgentAt(seeded, NOW_ISO)

      expect((await loadWorkspace(seeded.storage)).agentRequests).toStrictEqual([
        { job: 'stage-moved', stage: 'task-creation' },
      ])
    },
  )
})
