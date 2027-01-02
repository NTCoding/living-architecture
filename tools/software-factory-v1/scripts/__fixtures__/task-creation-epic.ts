import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  createCanonicalIssueFixtures,
  type StandInGhIssueRecord,
  type StandInGhRecords,
} from '@software-factory/issue-tracking-use-cases'
import { StandInGhJsonFile } from '@software-factory/issue-tracking-use-cases/node'
import type {
  AgentRequestSnapshot,
  CommentThreadSnapshot,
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
import { gitHubCliOf } from '../issue-tracker-cli'
import { runMockAgentOnce } from '../mock-agent'
import { scriptedStageWriting } from '../scripted-stage-writing'
import type { StageWriting } from '../stage-writing'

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

interface TaskCreationEpicSeed {
  readonly agentRequests?: readonly AgentRequestSnapshot[]
  readonly deliveryMarkdown?: string
  readonly deliveryStatus?: DocumentStatus
  readonly withoutDeliveryDocument?: boolean
  readonly threads?: readonly CommentThreadSnapshot[]
}

export interface SeededTaskCreationEpic {
  readonly artifactsDirectory: string
  readonly issuesFilePath: string
  readonly storage: GitFilesystemPlanningStorageClient
  readonly gitHub: ReturnType<typeof gitHubCliOf>
  readonly highestCanonicalNumber: number
}

export function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), prefix))
  onTestFinished(() => {
    rmSync(dir, { recursive: true, force: true })
  })
  return dir
}

/** An epic with a document for every stage. */
export function completelyPlannedEpic(): EpicSnapshot {
  const epic = createCanonicalPlanningFixtures().epics.find(
    (candidate) => candidate.slug === 'role-check-incremental-cache',
  )
  if (epic === undefined) {
    throw new MissingCanonicalEpicError()
  }
  return epic
}

export async function seedTaskCreationEpic(
  seed: TaskCreationEpicSeed = {},
): Promise<SeededTaskCreationEpic> {
  const root = makeTempDir('sf-mock-agent-issues-')
  const artifactsDirectory = path.join(root, 'PRDs')
  const issuesFilePath = path.join(root, 'issues.json')
  const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })

  const fixture = createCanonicalPlanningFixtures()
  const templateEpic = completelyPlannedEpic()
  const baseDocs = fixture.documents.filter((document) => document.epicSlug === templateEpic.slug)
  await storage.saveEpicRecord(
    {
      epic: {
        ...templateEpic,
        slug: EPIC_SLUG,
        title: 'Issue Seeding Check',
        stage: 'task-creation',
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
      threads: seed.threads ?? [],
      agentEdits: [],
      questions: [],
      agentRequests: seed.agentRequests ?? [{ job: 'stage-moved', stage: 'task-creation' }],
    },
    { kind: 'create-new' },
  )

  return {
    artifactsDirectory,
    issuesFilePath,
    storage,
    gitHub: gitHubCliOf(issuesFilePath),
    highestCanonicalNumber: Math.max(
      ...[
        ...createCanonicalIssueFixtures().issues,
        ...createCanonicalIssueFixtures().pullRequests,
      ].map((record) => record.number),
    ),
  }
}

export async function loadWorkspace(
  storage: GitFilesystemPlanningStorageClient,
): Promise<EpicWorkspaceQueryModel> {
  return new GetEpicWorkspace(new EpicWorkspaceLoader(storage)).execute({ epicSlug: EPIC_SLUG })
}

export async function runTheAgentAt(
  seeded: SeededTaskCreationEpic,
  nowIso: string,
  stageWriting: StageWriting = scriptedStageWriting(),
): Promise<readonly string[]> {
  return runMockAgentOnce({
    artifactsDirectory: seeded.artifactsDirectory,
    gitHub: seeded.gitHub,
    nowIso,
    stageWriting,
  })
}

export function gitHubRecords(seeded: SeededTaskCreationEpic): StandInGhRecords {
  return new StandInGhJsonFile(seeded.issuesFilePath, createCanonicalIssueFixtures()).read()
}

export function openedIssues(seeded: SeededTaskCreationEpic): readonly StandInGhIssueRecord[] {
  return gitHubRecords(seeded).issues.filter(
    (issue) => issue.number > seeded.highestCanonicalNumber,
  )
}
