import { describe, expect, it } from 'vitest'
import {
  CreateCommentThread,
  EpicRepository,
  RecordDeliverableIssue,
} from '@software-factory/planning-use-cases'
import {
  EPIC_SLUG,
  gitHubRecords,
  loadWorkspace,
  openedIssues,
  seedTaskCreationEpic,
  type SeededTaskCreationEpic,
} from './__fixtures__/task-creation-epic'
import { GitHubCliUnavailableError } from '@software-factory/issue-tracking-use-cases'
import { UnacceptableDeliverableIssue } from './issue-acceptance'
import { pendingIssueWorkOf, writeIssue, type IssueWorkPending } from './issue-work'
import { scriptedIssue } from './scripted-issue'
import { STAGE_INSTRUCTIONS_DIRECTORY } from './stage-instructions'
import type { StageWriting } from './stage-writing'

const NOW_ISO = '2026-12-03T10:00:00.000Z'

class NoIssueWork extends Error {
  constructor() {
    super('The epic waits on the agent for no issue.')
    this.name = 'NoIssueWork'
  }
}

async function pendingIn(seeded: SeededTaskCreationEpic): Promise<IssueWorkPending> {
  const pending = pendingIssueWorkOf({
    epicSlug: EPIC_SLUG,
    workspace: await loadWorkspace(seeded.storage),
    stageInstructionsDirectory: STAGE_INSTRUCTIONS_DIRECTORY,
    paths: [],
  })
  if (pending === undefined) {
    throw new NoIssueWork()
  }
  return pending
}

async function writeWith(
  seeded: SeededTaskCreationEpic,
  deliverableIssue: StageWriting['deliverableIssue'],
): Promise<string> {
  const epics = new EpicRepository(seeded.storage)
  return writeIssue({
    pending: await pendingIn(seeded),
    commands: {
      nowIso: NOW_ISO,
      gitHub: seeded.gitHub,
      recordDeliverableIssue: new RecordDeliverableIssue(epics),
      createCommentThread: new CreateCommentThread(epics),
    },
    stageWriting: { deliverableIssue },
  })
}

describe('pendingIssueWorkOf', () => {
  it('returns the first deliverable without an issue', async () => {
    const { briefing } = await pendingIn(await seedTaskCreationEpic())

    expect(briefing.deliverable.code).toBe('D1.1')
  })

  it('gives the agent every approved document before task creation', async () => {
    const { briefing } = await pendingIn(await seedTaskCreationEpic())

    expect(briefing.approvedArtefacts.map((artefact) => artefact.documentType)).toStrictEqual([
      'problem-definition',
      'solution-exploration',
      'prd',
      'architecture',
      'dogfooding',
      'delivery',
    ])
  })
})

describe('writeIssue', () => {
  it('opens the issue with the label of the epic', async () => {
    const seeded = await seedTaskCreationEpic()

    await writeWith(seeded, async (briefing) => scriptedIssue(briefing))

    expect(openedIssues(seeded).map((issue) => issue.labels)).toStrictEqual([
      [{ name: `prd:${EPIC_SLUG}` }],
    ])
  })

  it('opens one issue when the number of the first try was never recorded', async () => {
    const seeded = await seedTaskCreationEpic()
    const pending = await pendingIn(seeded)
    const lostTry = {
      pending,
      commands: {
        nowIso: NOW_ISO,
        gitHub: seeded.gitHub,
        recordDeliverableIssue: { execute: async () => Promise.reject(new NoIssueWork()) },
        createCommentThread: new CreateCommentThread(new EpicRepository(seeded.storage)),
      },
      stageWriting: { deliverableIssue: async () => scriptedIssue(pending.briefing) },
    }
    await expect(writeIssue(lostTry)).rejects.toThrow(NoIssueWork)

    await writeWith(seeded, async (briefing) => scriptedIssue(briefing))

    expect(openedIssues(seeded)).toHaveLength(1)
  })

  it('leaves GitHub as it was for an issue that misses a section', async () => {
    const seeded = await seedTaskCreationEpic()
    const before = gitHubRecords(seeded)

    await expect(writeWith(seeded, async () => '# Build the store')).rejects.toThrow(
      UnacceptableDeliverableIssue,
    )

    expect(gitHubRecords(seeded)).toStrictEqual(before)
  })

  it('comments on the delivery plan when the agent answers BLOCK', async () => {
    const seeded = await seedTaskCreationEpic()

    await writeWith(seeded, async () => 'BLOCK\n- Nobody decided where the store is.')

    const { threads } = await loadWorkspace(seeded.storage)
    expect(threads[0]?.anchor.headingPath).toBe('D1.1: Build the store')
    expect(threads[0]?.messages[0]?.body).toContain('- Nobody decided where the store is.')
  })

  it('comments on the delivery plan when GitHub is not available', async () => {
    const seeded = await seedTaskCreationEpic()
    const epics = new EpicRepository(seeded.storage)

    await writeIssue({
      pending: await pendingIn(seeded),
      commands: {
        nowIso: NOW_ISO,
        gitHub: {
          requireWriteAccess: () =>
            Promise.reject(new GitHubCliUnavailableError('gh is signed out')),
          ensureMilestone: seeded.gitHub.ensureMilestone,
          ensureLabel: seeded.gitHub.ensureLabel,
          ensureIssue: seeded.gitHub.ensureIssue,
        },
        recordDeliverableIssue: new RecordDeliverableIssue(epics),
        createCommentThread: new CreateCommentThread(epics),
      },
      stageWriting: { deliverableIssue: async (briefing) => scriptedIssue(briefing) },
    })

    const { threads } = await loadWorkspace(seeded.storage)
    expect(threads[0]?.anchor.headingPath).toBe('D1.1: Build the store')
    expect(threads[0]?.messages[0]?.body).toContain('gh is signed out')
  })

  it('leaves GitHub as it was when the agent answers BLOCK', async () => {
    const seeded = await seedTaskCreationEpic()
    const before = gitHubRecords(seeded)

    await writeWith(seeded, async () => 'BLOCK\n- Nobody decided where the store is.')

    expect(gitHubRecords(seeded)).toStrictEqual(before)
  })
})
