import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createCanonicalIssueFixtures } from '@software-factory/issue-tracking-use-cases'
import {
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
import { runMockAgentOnce } from './mock-agent'
import { scriptedStageWriting } from './scripted-stage-writing'

const tempDirectories: string[] = []

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), prefix))
  tempDirectories.push(dir)
  return dir
}

describe('runMockAgentOnce', () => {
  afterEach(() => {
    for (const dir of tempDirectories.splice(0)) {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('creates open sandbox issues, injects (#N) into delivery.md, and links them on planning-complete', async () => {
    const root = makeTempDir('sf-mock-agent-issues-')
    const artifactsDirectory = path.join(root, 'PRDs')
    const issuesFilePath = path.join(root, 'issues.json')
    const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })

    const canonicalIssues = createCanonicalIssueFixtures()
    writeIssueFixturesFile(issuesFilePath, canonicalIssues)

    const seed = createCanonicalPlanningFixtures()
    const templateEpic = seed.epics[0]
    if (templateEpic === undefined) {
      throw new Error('Expected at least one canonical epic fixture')
    }
    const baseDocs = seed.documents.filter((document) => document.epicSlug === templateEpic.slug)
    const epicSlug = 'issue-seeding-check'
    await storage.saveEpicRecord(
      {
        epic: {
          ...templateEpic,
          slug: epicSlug,
          title: 'Issue Seeding Check',
          stage: 'planning-complete',
          githubMilestone: undefined,
          githubIssueNumbers: [],
        },
        documents: baseDocs.map((document) =>
          document.docType === 'delivery'
            ? {
                ...document,
                epicSlug,
                status: 'approved',
                markdown: [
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
                ].join('\n'),
              }
            : { ...document, epicSlug, status: 'approved' },
        ),
        threads: [],
        agentEdits: [],
        questions: [],
        agentRequests: [],
      },
      { isNew: true },
    )

    const stageWriting = scriptedStageWriting()
    const firstMoves = await runMockAgentOnce({
      artifactsDirectory,
      issuesFilePath,
      nowIso: '2026-12-03T10:00:00.000Z',
      stageWriting,
    })

    expect(firstMoves).toContain(`created 2 issues for ${epicSlug}`)

    const highestCanonical = Math.max(...canonicalIssues.tickets.map((ticket) => ticket.number))
    const expectedFirst = highestCanonical + 1
    const expectedSecond = highestCanonical + 2

    const storedIssues = readIssueFixturesFile(issuesFilePath)
    const createdTickets = storedIssues.tickets.filter(
      (ticket) => ticket.number === expectedFirst || ticket.number === expectedSecond,
    )
    expect(createdTickets.map((ticket) => ({ number: ticket.number, state: ticket.state }))).toStrictEqual([
      { number: expectedFirst, state: 'open' },
      { number: expectedSecond, state: 'open' },
    ])

    const workspace = await new GetEpicWorkspace(new EpicWorkspaceLoader(storage)).execute({
      epicSlug,
    })
    expect(workspace.epic.githubMilestone).toBe(epicSlug)
    expect(workspace.epic.githubIssueNumbers).toStrictEqual([expectedFirst, expectedSecond])

    const deliveryDoc = workspace.documents.find((doc) => doc.docType === 'delivery')
    expect(deliveryDoc?.markdown).toContain(`#### D1.1: Build the store (#${String(expectedFirst)})`)
    expect(deliveryDoc?.markdown).toContain(`#### D1.2: Wire the adapter (#${String(expectedSecond)})`)

    const secondMoves = await runMockAgentOnce({
      artifactsDirectory,
      issuesFilePath,
      nowIso: '2026-12-03T10:01:00.000Z',
      stageWriting,
    })
    expect(secondMoves).toStrictEqual([])
  })

  it('acknowledges agent-notified document edits once thinking time elapses', async () => {
    const root = makeTempDir('sf-mock-agent-sync-')
    const artifactsDirectory = path.join(root, 'PRDs')
    const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    const seed = createCanonicalPlanningFixtures()
    const targetEpic = seed.epics[0]
    if (targetEpic === undefined) {
      throw new Error('Expected at least one canonical epic fixture')
    }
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

    const stageWriting = scriptedStageWriting()
    const initialMoves = await runMockAgentOnce({
      artifactsDirectory,
      nowIso: '2026-12-03T11:00:00.000Z',
      stageWriting,
    })
    expect(initialMoves).toStrictEqual([])

    const completedMoves = await runMockAgentOnce({
      artifactsDirectory,
      nowIso: '2026-12-03T11:00:05.000Z',
      stageWriting,
    })
    expect(completedMoves).toStrictEqual([`reviewed edits for prd of ${targetEpic.slug}`])

    const workspace = await new GetEpicWorkspace(new EpicWorkspaceLoader(storage)).execute({
      epicSlug: targetEpic.slug,
    })
    expect(workspace.agentRequests).toStrictEqual([])
  })
})
