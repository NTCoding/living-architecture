import { mkdirSync, rmSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { createCanonicalTelemetryFixtures } from '@software-factory/execution-telemetry-use-cases'
import type {
  ExecutionRunSummary,
  ExecutionStepName,
  ReviewerName,
} from '@software-factory/execution-telemetry-published-language'
import { createCanonicalIssueFixtures } from '@software-factory/issue-tracking-use-cases'
import { StandInGhJsonFile } from '@software-factory/issue-tracking-use-cases/node'
import {
  DocumentRevision,
  type PlanningDocumentSnapshot,
} from '@software-factory/planning-published-language'
import { createCanonicalPlanningFixtures } from '@software-factory/planning-use-cases'
import {
  agentPresenceFilePathOf,
  GitFilesystemPlanningStorageClient,
} from '@software-factory/planning-use-cases/node'
import { DEMO_EPIC_COMMENT_THREADS } from './demo-comment-threads'
import { DEMO_EPIC_PRD, DEMO_EPIC_SLUG } from './demo-epic'
import {
  RUN_DATABASE_SCHEMA,
  recordReviewCycle,
  recordRun,
  type RecordedStep,
} from './run-recording'
import { seedAgentActivity } from './seed-agent-activity'

const FACTORY_ROOT = path.resolve(process.cwd(), 'tools/software-factory-v1')
export const SANDBOX_FLAG = '--sandbox'

export const SANDBOX_DIRECTORY = path.join(FACTORY_ROOT, '.test-sandbox')

/**
 * Where a sandbox keeps the epics the app reads, the telemetry it writes and the fixture issues it
 * raises, so a run can hold its sandbox anywhere on the machine instead of one fixed directory.
 * @riviere-role main
 */
export interface SandboxPaths {
  readonly factoryDirectory: string
  readonly artifactsDirectory: string
  readonly telemetryDatabasePath: string
  readonly issuesFilePath: string
}

/** @riviere-role main */
export function sandboxPathsIn(sandboxDirectory: string): SandboxPaths {
  const factoryDirectory = path.join(sandboxDirectory, '.factory')
  return {
    factoryDirectory,
    artifactsDirectory: path.join(sandboxDirectory, 'artifacts', 'planning', 'PRDs'),
    telemetryDatabasePath: path.join(factoryDirectory, 'mastra.db'),
    issuesFilePath: path.join(factoryDirectory, 'issues.json'),
  }
}

/**
 * The directory a run seeds, which is the one it names with `--sandbox` and the fixed sandbox of
 * the repository otherwise.
 * @riviere-role main
 */
export function sandboxDirectoryOf(argv: readonly string[]): string {
  const flagIndex = argv.indexOf(SANDBOX_FLAG)
  if (flagIndex === -1) {
    return SANDBOX_DIRECTORY
  }
  const reported = argv[flagIndex + 1]
  if (reported === undefined) {
    throw new MissingSandboxDirectoryValue()
  }
  return reported
}

/** @riviere-role cli-error */
export class MissingSandboxDirectoryValue extends Error {
  constructor() {
    super(`${SANDBOX_FLAG} needs the directory the sandbox should live in.`)
    this.name = 'MissingSandboxDirectoryValue'
  }
}

const SANDBOX_PATHS = sandboxPathsIn(SANDBOX_DIRECTORY)

export const SANDBOX_ARTIFACTS_DIRECTORY = SANDBOX_PATHS.artifactsDirectory
export const SANDBOX_FACTORY_DIRECTORY = SANDBOX_PATHS.factoryDirectory
export const SANDBOX_DATABASE_PATH = SANDBOX_PATHS.telemetryDatabasePath
export const SANDBOX_ISSUES_PATH = SANDBOX_PATHS.issuesFilePath

/** The made-up epic has a PRD as long as a real one, so its comments have something to quote. */
function withDemoPrd(document: PlanningDocumentSnapshot): PlanningDocumentSnapshot {
  if (document.epicSlug !== DEMO_EPIC_SLUG || document.docType !== 'prd') {
    return document
  }
  return {
    ...document,
    markdown: DEMO_EPIC_PRD,
    revision: DocumentRevision.fromContent(DEMO_EPIC_PRD).toString(),
  }
}

async function seedPlanningArtifacts(artifactsDirectory: string): Promise<void> {
  const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
  const seed = createCanonicalPlanningFixtures()
  for (const epic of seed.epics) {
    const canonicalThreads = seed.threads.filter((thread) => thread.epicSlug === epic.slug)
    await storage.saveEpicRecord(
      {
        epic,
        documents: seed.documents
          .filter((document) => document.epicSlug === epic.slug)
          .map(withDemoPrd),
        threads: epic.slug === DEMO_EPIC_SLUG ? DEMO_EPIC_COMMENT_THREADS : canonicalThreads,
        agentEdits: seed.agentEdits.filter((notice) => notice.epicSlug === epic.slug),
        questions: seed.questions.filter((questions) => questions.epicSlug === epic.slug),
        agentRequests: seed.agentRequests[epic.slug] ?? [],
      },
      { kind: 'create-new' },
    )
  }
}

const WORKFLOW_STEP_BY_EXECUTION_STEP: Readonly<Record<ExecutionStepName, string>> = {
  setup: 'load-issue',
  plan: 'draft-plan',
  implement: 'implement',
  'create-pr': 'open-pull-request',
  'ai-review': 'review-cycle',
  'human-review': 'mark-ready-for-human',
}

const REVIEWER_IN_WORKFLOW: Readonly<Record<ReviewerName, string>> = {
  arch: 'architecture-review',
  'code-review': 'code-review',
  bugs: 'bug-scanner',
  'task-check': 'task-check',
  coderabbit: 'wait-for-coderabbit',
}

const RUN_STATUS_IN_WORKFLOW = {
  queued: 'running',
  running: 'running',
  suspended: 'suspended',
  completed: 'success',
  failed: 'failed',
} as const

function stepsOf(run: ExecutionRunSummary, startedAt: Date): readonly RecordedStep[] {
  const isOpen = run.status === 'running' || run.status === 'suspended'
  return run.steps.map((step, index) => {
    const earlierSeconds = run.steps
      .slice(0, index)
      .reduce((total, earlier) => total + earlier.durationSeconds, 0)
    const start = new Date(startedAt.getTime() + earlierSeconds * 1000)
    const isNewest = index === run.steps.length - 1
    return {
      name: WORKFLOW_STEP_BY_EXECUTION_STEP[step.step],
      startedAt: start,
      endedAt: isOpen && isNewest ? null : new Date(start.getTime() + step.durationSeconds * 1000),
      ...(step.step === 'create-pr'
        ? { output: { pullRequestNumber: run.prNumber, pullRequestUrl: run.prUrl } }
        : {}),
      ...(isNewest && run.waitsFor !== undefined ? { suspendPayload: { ...run.waitsFor } } : {}),
    }
  })
}

function seedReview(database: DatabaseSync, run: ExecutionRunSummary, runId: string): void {
  if (run.verdicts.length === 0) {
    return
  }
  const reviewedAt = new Date(run.updatedAt)
  const codeRabbit = run.verdicts.find((verdict) => verdict.reviewer === 'coderabbit')
  recordReviewCycle(database, {
    runId,
    cycleNumber: 1,
    startedAt: reviewedAt,
    endedAt: codeRabbit?.status === 'waiting' ? null : reviewedAt,
    results: Object.fromEntries(
      run.verdicts
        .filter((verdict) => verdict.reviewer !== 'coderabbit')
        .map((verdict) => [
          REVIEWER_IN_WORKFLOW[verdict.reviewer],
          verdict.status === 'findings' ? 'OPEN_FEEDBACK' : 'APPROVED',
        ]),
    ),
    codeRabbitStatus: codeRabbit?.status === 'waiting' ? undefined : 'reviewed',
  })
}

/**
 * The demo runs as if the newest of them did something right now. A run that works without a sign
 * of life for too long counts as failed, so the demo runs can't keep their old dates.
 */
function runsUntilNow(runs: readonly ExecutionRunSummary[]): readonly ExecutionRunSummary[] {
  const newest = Math.max(...runs.map((run) => Date.parse(run.updatedAt)))
  const offset = Date.now() - newest
  return runs.map((run) => ({
    ...run,
    updatedAt:
      run.status === 'running'
        ? new Date().toISOString()
        : new Date(Date.parse(run.updatedAt) + offset).toISOString(),
  }))
}

function seedTelemetry(paths: SandboxPaths): void {
  mkdirSync(paths.factoryDirectory, { recursive: true })
  const database = new DatabaseSync(paths.telemetryDatabasePath)
  database.exec(RUN_DATABASE_SCHEMA)
  const seed = createCanonicalTelemetryFixtures()
  for (const run of runsUntilNow(seed.runs)) {
    const runId = `issue-${String(run.issueNumber)}-1`
    const updatedAt = new Date(run.updatedAt)
    const startedAt = new Date(updatedAt.getTime() - run.totalDurationSeconds * 1000)
    recordRun(database, {
      workflowName: 'start-implementation',
      runId,
      status: RUN_STATUS_IN_WORKFLOW[run.status],
      startedAt,
      updatedAt,
      input: { issueNumber: run.issueNumber, attempt: 1, ...run.settings },
      steps: stepsOf(run, startedAt),
      errorMessage: run.failureReason,
    })
    seedReview(database, run, runId)
    const spansAndTokens = seed.spansByRun[run.runId]
    const toolCalls = seed.toolCallsByRun[run.runId]
    const transcripts = seed.transcriptsByRun[run.runId]
    if (spansAndTokens !== undefined && toolCalls !== undefined && transcripts !== undefined) {
      seedAgentActivity(database, { runId, startedAt, spansAndTokens, toolCalls, transcripts })
    }
  }
  database.close()
}

export async function seedSandbox(): Promise<void> {
  await seedSandboxIn(SANDBOX_DIRECTORY)
}

/** No agent has looked at a new sandbox yet, even when one worked in the sandbox before it. */
function forgetAgentOf(artifactsDirectory: string): void {
  rmSync(agentPresenceFilePathOf({ workingDirectory: process.cwd(), artifactsDirectory }), {
    force: true,
  })
}

/**
 * Seeds a sandbox at one directory, holding the epics, the telemetry and the fixture issues the
 * factory reads, and hands back where each of them landed.
 * @riviere-role main
 */
export async function seedSandboxIn(sandboxDirectory: string): Promise<SandboxPaths> {
  const paths = sandboxPathsIn(sandboxDirectory)
  rmSync(sandboxDirectory, { recursive: true, force: true })
  forgetAgentOf(paths.artifactsDirectory)
  mkdirSync(paths.artifactsDirectory, { recursive: true })
  await seedPlanningArtifacts(paths.artifactsDirectory)
  seedTelemetry(paths)
  const issues = createCanonicalIssueFixtures()
  new StandInGhJsonFile(paths.issuesFilePath, issues).write(issues)
  return paths
}

if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  const sandboxDirectory = sandboxDirectoryOf(process.argv.slice(2))
  seedSandboxIn(sandboxDirectory).then(
    () => process.stdout.write(`Seeded the factory sandbox at ${sandboxDirectory}\n`),
    (error: unknown) => {
      process.stderr.write(`${String(error)}\n`)
      process.exitCode = 1
    },
  )
}
