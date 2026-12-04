import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createCanonicalIssueFixtures } from '@software-factory/issue-tracking-use-cases'
import {
  JsonFileIssueTrackerAdapter,
  readIssueFixturesFile,
  writeIssueFixturesFile,
} from '@software-factory/issue-tracking-use-cases/node'
import {
  EpicRepository,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  NotifyAgentOfDocumentEdits,
  createCanonicalPlanningFixtures,
} from '@software-factory/planning-use-cases'
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
import type {
  AgentRequestSnapshot,
  EpicSnapshot,
} from '@software-factory/planning-published-language'
import { runMockAgentOnce } from './mock-agent'
import { scriptedStageWriting } from './scripted-stage-writing'

const EPIC_SLUG = 'issue-seeding-check'

const ISSUE_SEEDING_DELIVERY = [
  '# Issue Seeding Check',
  '',
  '## Milestones and deliverables',
  '',
  '### M1: Foundation',
  '',
  '#### D1.1: Build the store',
  '',
  '#### D1.2: Wire the adapter',
  '',
].join('\n')

const tempDirectories: string[] = []

class MissingCanonicalEpicError extends Error {
  constructor() {
    super('The canonical planning fixtures hold no epic to build the test epic from.')
    this.name = 'MissingCanonicalEpicError'
  }
}

interface SeededPlanningCompleteEpic {
  readonly artifactsDirectory: string
  readonly issuesFilePath: string
  readonly storage: GitFilesystemPlanningStorageClient
  readonly issueTracker: JsonFileIssueTrackerAdapter
  readonly highestCanonicalIssueNumber: number
}

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), prefix))
  tempDirectories.push(dir)
  return dir
}

function firstCanonicalEpic(): EpicSnapshot {
  const epic = createCanonicalPlanningFixtures().epics[0]
  if (epic === undefined) {
    throw new MissingCanonicalEpicError()
  }
  return epic
}

async function seedPlanningCompleteEpic(
  agentRequests: readonly AgentRequestSnapshot[] = [],
): Promise<SeededPlanningCompleteEpic> {
  const root = makeTempDir('sf-mock-agent-issues-')
  const artifactsDirectory = path.join(root, 'PRDs')
  const issuesFilePath = path.join(root, 'issues.json')
  const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
  const canonicalIssues = createCanonicalIssueFixtures()
  writeIssueFixturesFile(issuesFilePath, canonicalIssues)

  const seed = createCanonicalPlanningFixtures()
  const templateEpic = firstCanonicalEpic()
  const baseDocs = seed.documents.filter((document) => document.epicSlug === templateEpic.slug)
  await storage.saveEpicRecord(
    {
      epic: {
        ...templateEpic,
        slug: EPIC_SLUG,
        title: 'Issue Seeding Check',
        stage: 'planning-complete',
        githubMilestone: undefined,
        githubIssueNumbers: [],
      },
      documents: baseDocs.map((document) =>
        document.docType === 'delivery'
          ? {
              ...document,
              epicSlug: EPIC_SLUG,
              status: 'approved',
              markdown: ISSUE_SEEDING_DELIVERY,
            }
          : { ...document, epicSlug: EPIC_SLUG, status: 'approved' },
      ),
      threads: [],
      agentEdits: [],
      questions: [],
      agentRequests,
    },
    { isNew: true },
  )

  return {
    artifactsDirectory,
    issuesFilePath,
    storage,
    issueTracker: new JsonFileIssueTrackerAdapter(issuesFilePath),
    highestCanonicalIssueNumber: Math.max(
      ...canonicalIssues.tickets.map((ticket) => ticket.number),
    ),
  }
}

async function loadWorkspace(storage: GitFilesystemPlanningStorageClient) {
  return new GetEpicWorkspace(new EpicWorkspaceLoader(storage)).execute({ epicSlug: EPIC_SLUG })
}

describe('runMockAgentOnce', () => {
  afterEach(() => {
    for (const dir of tempDirectories.splice(0)) {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('opens one issue per deliverable of an epic that is already at planning complete', async () => {
    const seeded = await seedPlanningCompleteEpic([
      { job: 'stage-moved', stage: 'planning-complete' },
    ])

    const moves = await runMockAgentOnce({
      artifactsDirectory: seeded.artifactsDirectory,
      issueTracker: seeded.issueTracker,
      nowIso: '2026-12-03T10:00:00.000Z',
      stageWriting: scriptedStageWriting(),
    })

    expect(moves).toContain(`created 2 issues for ${EPIC_SLUG}`)
    expect(
      readIssueFixturesFile(seeded.issuesFilePath)
        .tickets.filter((ticket) => ticket.number > seeded.highestCanonicalIssueNumber)
        .map((ticket) => ({
          number: ticket.number,
          state: ticket.state,
          title: ticket.title,
          milestoneTitle: ticket.milestoneTitle,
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

  it('writes each issue number beside its deliverable heading and records it on the epic', async () => {
    const seeded = await seedPlanningCompleteEpic()
    const expectedFirst = seeded.highestCanonicalIssueNumber + 1
    const expectedSecond = seeded.highestCanonicalIssueNumber + 2

    await runMockAgentOnce({
      artifactsDirectory: seeded.artifactsDirectory,
      issueTracker: seeded.issueTracker,
      nowIso: '2026-12-03T10:00:00.000Z',
      stageWriting: scriptedStageWriting(),
    })

    const workspace = await loadWorkspace(seeded.storage)
    const deliveryDoc = workspace.documents.find((doc) => doc.docType === 'delivery')
    expect(deliveryDoc?.markdown).toContain(
      `#### D1.1: Build the store (#${String(expectedFirst)})`,
    )
    expect(deliveryDoc?.markdown).toContain(
      `#### D1.2: Wire the adapter (#${String(expectedSecond)})`,
    )
    expect(workspace.epic.githubMilestone).toBe(EPIC_SLUG)
    expect(workspace.epic.githubIssueNumbers).toStrictEqual([expectedFirst, expectedSecond])
  })

  it('opens nothing when it runs again over the issues it already opened', async () => {
    const seeded = await seedPlanningCompleteEpic()
    await runMockAgentOnce({
      artifactsDirectory: seeded.artifactsDirectory,
      issueTracker: seeded.issueTracker,
      nowIso: '2026-12-03T10:00:00.000Z',
      stageWriting: scriptedStageWriting(),
    })

    const secondMoves = await runMockAgentOnce({
      artifactsDirectory: seeded.artifactsDirectory,
      issueTracker: seeded.issueTracker,
      nowIso: '2026-12-03T10:01:00.000Z',
      stageWriting: scriptedStageWriting(),
    })

    expect(secondMoves).toStrictEqual([])
    expect(readIssueFixturesFile(seeded.issuesFilePath).tickets).toHaveLength(
      createCanonicalIssueFixtures().tickets.length + 2,
    )
  })

  it('acknowledges agent-notified document edits once thinking time elapses', async () => {
    const root = makeTempDir('sf-mock-agent-sync-')
    const artifactsDirectory = path.join(root, 'PRDs')
    const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    const seed = createCanonicalPlanningFixtures()
    const targetEpic = firstCanonicalEpic()
    const issueTracker = new JsonFileIssueTrackerAdapter(path.join(root, 'issues.json'))
    await storage.saveEpicRecord(
      {
        epic: targetEpic,
        documents: seed.documents.filter((document) => document.epicSlug === targetEpic.slug),
        threads: [],
        agentEdits: [],
        questions: [],
        agentRequests: [],
      },
      { isNew: true },
    )

    const notify = new NotifyAgentOfDocumentEdits(new EpicRepository(storage))
    await notify.execute({
      epicSlug: targetEpic.slug,
      stage: 'prd',
      nowIso: '2026-12-03T11:00:00.000Z',
    })

    const initialMoves = await runMockAgentOnce({
      artifactsDirectory,
      issueTracker,
      nowIso: '2026-12-03T11:00:00.000Z',
      stageWriting: scriptedStageWriting(),
    })
    expect(initialMoves).toStrictEqual([])

    const completedMoves = await runMockAgentOnce({
      artifactsDirectory,
      issueTracker,
      nowIso: '2026-12-03T11:00:05.000Z',
      stageWriting: scriptedStageWriting(),
    })
    expect(completedMoves).toStrictEqual([`reviewed edits for prd of ${targetEpic.slug}`])

    const workspace = await new GetEpicWorkspace(new EpicWorkspaceLoader(storage)).execute({
      epicSlug: targetEpic.slug,
    })
    expect(workspace.agentRequests).toStrictEqual([])
  })

  it('completes the stage-moved request task creation serves', async () => {
    const seeded = await seedPlanningCompleteEpic([
      { job: 'stage-moved', stage: 'planning-complete' },
    ])

    const moves = await runMockAgentOnce({
      artifactsDirectory: seeded.artifactsDirectory,
      issueTracker: seeded.issueTracker,
      nowIso: '2026-12-03T10:00:00.000Z',
      stageWriting: scriptedStageWriting(),
    })

    expect(moves).toStrictEqual([`created 2 issues for ${EPIC_SLUG}`])
    expect((await loadWorkspace(seeded.storage)).agentRequests).toStrictEqual([])
  })
})
