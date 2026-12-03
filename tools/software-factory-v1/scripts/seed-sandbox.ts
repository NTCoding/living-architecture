import { mkdirSync, rmSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { createCanonicalTelemetryFixtures } from '@software-factory/execution-telemetry-use-cases'
import { createCanonicalIssueFixtures } from '@software-factory/issue-tracking-use-cases'
import { writeIssueFixturesFile } from '@software-factory/issue-tracking-use-cases/node'
import { createCanonicalPlanningFixtures } from '@software-factory/planning-use-cases'
import { GitFilesystemPlanningStorageClient } from '@software-factory/planning-use-cases/node'
import { DEMO_EPIC_COMMENT_THREADS, DEMO_EPIC_SLUG } from './demo-comment-threads'

const FACTORY_ROOT = path.resolve(process.cwd(), 'tools/software-factory-v1')
export const SANDBOX_DIRECTORY = path.join(FACTORY_ROOT, '.test-sandbox')
export const SANDBOX_ARTIFACTS_DIRECTORY = path.join(
  SANDBOX_DIRECTORY,
  'artifacts',
  'planning',
  'PRDs',
)
export const SANDBOX_FACTORY_DIRECTORY = path.join(SANDBOX_DIRECTORY, '.factory')
export const SANDBOX_DATABASE_PATH = path.join(SANDBOX_FACTORY_DIRECTORY, 'mastra.db')
export const SANDBOX_ISSUES_PATH = path.join(SANDBOX_FACTORY_DIRECTORY, 'issues.json')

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
    name text not null,
    spanType text not null,
    isEvent integer not null,
    startedAt text not null,
    endedAt text,
    runId text,
    threadId text,
    errorPreview text,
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

function seedPlanningArtifacts(): void {
  const storage = new GitFilesystemPlanningStorageClient({
    artifactsDirectory: SANDBOX_ARTIFACTS_DIRECTORY,
  })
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
      { isNew: true },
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

function seedTelemetry(): void {
  mkdirSync(SANDBOX_FACTORY_DIRECTORY, { recursive: true })
  const database = new DatabaseSync(SANDBOX_DATABASE_PATH)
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
  }
  database.close()
}

export function seedSandbox(): void {
  rmSync(SANDBOX_DIRECTORY, { recursive: true, force: true })
  mkdirSync(SANDBOX_ARTIFACTS_DIRECTORY, { recursive: true })
  seedPlanningArtifacts()
  seedTelemetry()
  writeIssueFixturesFile(SANDBOX_ISSUES_PATH, createCanonicalIssueFixtures())
}

if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  seedSandbox()
  process.stdout.write(`Seeded the factory sandbox at ${SANDBOX_DIRECTORY}\n`)
}
