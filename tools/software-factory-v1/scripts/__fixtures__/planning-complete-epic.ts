import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type {
  DeliveryTicketDraft,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import { createCanonicalIssueFixtures } from '@software-factory/issue-tracking-use-cases'
import {
  ensureJsonIssueTicket,
  readIssueFixturesFile,
  writeIssueFixturesFile,
} from '@software-factory/issue-tracking-use-cases/node'
import type {
  AgentRequestSnapshot,
  DocumentStatus,
  EpicSnapshot,
} from '@software-factory/planning-published-language'
import {
  createCanonicalPlanningFixtures,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  type EpicWorkspaceQueryModel,
} from '@software-factory/planning-use-cases'
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
import { onTestFinished } from 'vitest'
import { runMockAgentOnce } from '../mock-agent'
import { scriptedStageWriting } from '../scripted-stage-writing'

export const EPIC_SLUG = 'issue-seeding-check'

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

export const ISSUE_SEEDING_DELIVERY_WITH_ISSUES = [
  '# Issue Seeding Check',
  '',
  '## Milestones and deliverables',
  '',
  '### M1: Foundation',
  '',
  '#### D1.1: Build the store (#601)',
  '',
  '#### D1.2: Wire the adapter (#602)',
  '',
].join('\n')

class MissingCanonicalEpicError extends Error {
  constructor() {
    super('The canonical planning fixtures hold no epic to build the test epic from.')
    this.name = 'MissingCanonicalEpicError'
  }
}

interface PlanningCompleteEpicSeed {
  readonly agentRequests?: readonly AgentRequestSnapshot[]
  readonly deliveryMarkdown?: string
  readonly deliveryStatus?: DocumentStatus
  readonly withoutDeliveryDocument?: boolean
}

interface SeededPlanningCompleteEpic {
  readonly artifactsDirectory: string
  readonly issuesFilePath: string
  readonly storage: GitFilesystemPlanningStorageClient
  readonly createDeliveryTicket: (draft: DeliveryTicketDraft) => Promise<TrackedTicket>
  readonly highestCanonicalIssueNumber: number
}

export function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), prefix))
  onTestFinished(() => {
    rmSync(dir, { recursive: true, force: true })
  })
  return dir
}

export function firstCanonicalEpic(): EpicSnapshot {
  const epic = createCanonicalPlanningFixtures().epics[0]
  if (epic === undefined) {
    throw new MissingCanonicalEpicError()
  }
  return epic
}

export async function seedPlanningCompleteEpic(
  seed: PlanningCompleteEpicSeed = {},
): Promise<SeededPlanningCompleteEpic> {
  const root = makeTempDir('sf-mock-agent-issues-')
  const artifactsDirectory = path.join(root, 'PRDs')
  const issuesFilePath = path.join(root, 'issues.json')
  const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
  const canonicalIssues = createCanonicalIssueFixtures()
  writeIssueFixturesFile(issuesFilePath, canonicalIssues)

  const fixture = createCanonicalPlanningFixtures()
  const templateEpic = firstCanonicalEpic()
  const baseDocs = fixture.documents.filter((document) => document.epicSlug === templateEpic.slug)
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
      documents: baseDocs
        .filter(
          (document) => document.docType !== 'delivery' || seed.withoutDeliveryDocument !== true,
        )
        .map((document) =>
          document.docType === 'delivery'
            ? {
                ...document,
                epicSlug: EPIC_SLUG,
                status: seed.deliveryStatus ?? 'approved',
                markdown: seed.deliveryMarkdown ?? ISSUE_SEEDING_DELIVERY,
              }
            : { ...document, epicSlug: EPIC_SLUG, status: 'approved' },
        ),
      threads: [],
      agentEdits: [],
      questions: [],
      agentRequests: seed.agentRequests ?? [],
    },
    { kind: 'create-new' },
  )

  return {
    artifactsDirectory,
    issuesFilePath,
    storage,
    createDeliveryTicket: async (draft) => ensureJsonIssueTicket(issuesFilePath, draft),
    highestCanonicalIssueNumber: Math.max(
      ...canonicalIssues.tickets.map((ticket) => ticket.number),
    ),
  }
}

export async function loadWorkspace(
  storage: GitFilesystemPlanningStorageClient,
): Promise<EpicWorkspaceQueryModel> {
  return new GetEpicWorkspace(new EpicWorkspaceLoader(storage)).execute({ epicSlug: EPIC_SLUG })
}

export async function runTheAgentAt(
  seeded: SeededPlanningCompleteEpic,
  nowIso: string,
): Promise<readonly string[]> {
  return runMockAgentOnce({
    artifactsDirectory: seeded.artifactsDirectory,
    createDeliveryTicket: seeded.createDeliveryTicket,
    nowIso,
    stageWriting: scriptedStageWriting(),
  })
}

export function openedTickets(seeded: SeededPlanningCompleteEpic): readonly TrackedTicket[] {
  return readIssueFixturesFile(seeded.issuesFilePath).tickets.filter(
    (ticket) => ticket.number > seeded.highestCanonicalIssueNumber,
  )
}
