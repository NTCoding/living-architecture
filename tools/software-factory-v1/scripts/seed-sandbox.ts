import { mkdirSync, rmSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { createCanonicalTelemetryFixtures } from '@software-factory/execution-telemetry-use-cases'
import { createCanonicalIssueFixtures } from '@software-factory/issue-tracking-use-cases'
import { StandInGhJsonFile } from '@software-factory/issue-tracking-use-cases/node'
import { createCanonicalPlanningFixtures } from '@software-factory/planning-use-cases'
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
import { DEMO_EPIC_COMMENT_THREADS, DEMO_EPIC_SLUG } from './demo-comment-threads'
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

const SPAN_SCHEMA = `
  create table mastra_workflow_snapshot (
    workflow_name text,
    run_id text,
    resourceId text,
    snapshot text,
    createdAt text,
    updatedAt text
  );
  create table mastra_ai_spans (
    traceId text not null,
    spanId text not null,
    parentSpanId text,
    name text not null,
    spanType text not null,
    isEvent integer not null,
    startedAt text not null,
    endedAt text,
    runId text,
    threadId text,
    errorPreview text,
    attributes blob,
    createdAt text not null
  );
  create table mastra_messages (
    id text not null primary key,
    thread_id text not null,
    content text not null,
    role text not null,
    type text not null,
    createdAt text not null,
    resourceId text
  );
`

function seedPlanningArtifacts(artifactsDirectory: string): void {
  const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
  const seed = createCanonicalPlanningFixtures()
  for (const epic of seed.epics) {
    const canonicalThreads = seed.threads.filter((thread) => thread.epicSlug === epic.slug)
    void storage.saveEpicRecord(
      {
        epic,
        documents: seed.documents.filter((document) => document.epicSlug === epic.slug),
        threads: epic.slug === DEMO_EPIC_SLUG ? DEMO_EPIC_COMMENT_THREADS : canonicalThreads,
        agentEdits: seed.agentEdits.filter((notice) => notice.epicSlug === epic.slug),
        questions: seed.questions.filter((questions) => questions.epicSlug === epic.slug),
        agentRequests: seed.agentRequests[epic.slug] ?? [],
      },
      { kind: 'create-new' },
    )
  }
}

const WORKFLOW_STEP_BY_EXECUTION_STEP: Readonly<Record<string, string>> = {
  setup: 'load-issue',
  plan: 'draft-plan',
  implement: 'implement',
  'create-pr': 'open-pull-request',
  'ai-review': 'code-review',
  'human-review': 'mark-ready-for-human',
}

interface StepTimelineEntry {
  readonly step: { readonly step: string; readonly durationSeconds: number }
  readonly startMillis: number
  readonly endMillis: number
}

function buildStepTimeline(
  steps: readonly { readonly step: string; readonly durationSeconds: number }[],
  startMillis: number,
): readonly StepTimelineEntry[] {
  return steps.map((step, index) => {
    const previous = steps
      .slice(0, index)
      .reduce((total, earlier) => total + earlier.durationSeconds * 1000, 0)
    return {
      step,
      startMillis: startMillis + previous,
      endMillis: startMillis + previous + step.durationSeconds * 1000,
    }
  })
}

function seedTelemetry(paths: SandboxPaths): void {
  mkdirSync(paths.factoryDirectory, { recursive: true })
  const database = new DatabaseSync(paths.telemetryDatabasePath)
  database.exec(SPAN_SCHEMA)
  const seed = createCanonicalTelemetryFixtures()
  for (const run of seed.runs) {
    const runId = `issue-${String(run.issueNumber)}-1`
    const startedAt = new Date(Date.parse(run.updatedAt) - run.totalDurationSeconds * 1000)
    const runStillOpen = run.status === 'running' || run.status === 'suspended'
    database
      .prepare(
        'insert into mastra_workflow_snapshot (workflow_name, run_id, resourceId, snapshot, createdAt, updatedAt) values (?, ?, ?, ?, ?, ?)',
      )
      .run('start-implementation', runId, 'factory', '{}', startedAt.toISOString(), run.updatedAt)
    database
      .prepare(
        'insert into mastra_ai_spans (traceId, spanId, name, spanType, isEvent, startedAt, endedAt, runId, threadId, createdAt) values (?, ?, ?, ?, 0, ?, ?, ?, ?, ?)',
      )
      .run(
        `trace-${runId}`,
        `${runId}-run`,
        "workflow run: 'start-implementation'",
        'workflow_run',
        startedAt.toISOString(),
        runStillOpen ? null : run.updatedAt,
        runId,
        null,
        startedAt.toISOString(),
      )
    const stepTimeline = buildStepTimeline(run.steps, startedAt.getTime())
    for (const [index, step] of stepTimeline.entries()) {
      const stepEndMillis = step.endMillis
      database
        .prepare(
          'insert into mastra_ai_spans (traceId, spanId, name, spanType, isEvent, startedAt, endedAt, runId, threadId, createdAt) values (?, ?, ?, ?, 0, ?, ?, ?, ?, ?)',
        )
        .run(
          `trace-${runId}`,
          `${runId}-step-${String(index)}`,
          `workflow step: '${WORKFLOW_STEP_BY_EXECUTION_STEP[step.step.step] ?? step.step.step}'`,
          'workflow_step',
          new Date(step.startMillis).toISOString(),
          runStillOpen && index === stepTimeline.length - 1
            ? null
            : new Date(stepEndMillis).toISOString(),
          runId,
          null,
          new Date(step.startMillis).toISOString(),
        )
    }
    const spansAndTokens = seed.spansByRun[run.runId]
    const toolCalls = seed.toolCallsByRun[run.runId]
    const transcripts = seed.transcriptsByRun[run.runId]
    if (spansAndTokens !== undefined && toolCalls !== undefined && transcripts !== undefined) {
      seedAgentActivity(database, { runId, startedAt, spansAndTokens, toolCalls, transcripts })
    }
  }
  database.close()
}

export function seedSandbox(): void {
  seedSandboxIn(SANDBOX_DIRECTORY)
}

/**
 * Seeds a sandbox at one directory, holding the epics, the telemetry and the fixture issues the
 * factory reads, and hands back where each of them landed.
 * @riviere-role main
 */
export function seedSandboxIn(sandboxDirectory: string): SandboxPaths {
  const paths = sandboxPathsIn(sandboxDirectory)
  rmSync(sandboxDirectory, { recursive: true, force: true })
  mkdirSync(paths.artifactsDirectory, { recursive: true })
  seedPlanningArtifacts(paths.artifactsDirectory)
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
  seedSandboxIn(sandboxDirectory)
  process.stdout.write(`Seeded the factory sandbox at ${sandboxDirectory}\n`)
}
