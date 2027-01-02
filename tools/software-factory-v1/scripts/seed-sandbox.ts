import { mkdirSync, rmSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { createCanonicalTelemetryFixtures } from '@software-factory/execution-telemetry-use-cases'
import type {
  ExecutionRunSummary,
  ReviewerName,
  ReviewerVerdict,
  ReviewFinding,
  StepTiming,
} from '@software-factory/execution-telemetry-published-language'
import { createCanonicalIssueFixtures } from '@software-factory/issue-tracking-use-cases'
import { StandInGhJsonFile } from '@software-factory/issue-tracking-use-cases/node'
import { createCanonicalPlanningFixtures } from '@software-factory/planning-use-cases'
import {
  agentPresenceFilePathOf,
  GitFilesystemPlanningStorageClient,
} from '@software-factory/planning-use-cases/node'
import {
  RUN_DATABASE_SCHEMA,
  recordReviewRound,
  recordRun,
  type RecordedFinding,
  type RecordedStep,
  type ReviewerResult,
  type ReviewRoundRecording,
} from './run-recording'
import { seedAgentActivity, shifted } from './seed-agent-activity'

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

async function seedPlanningArtifacts(artifactsDirectory: string): Promise<void> {
  const storage = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
  const seed = createCanonicalPlanningFixtures()
  for (const epic of seed.epics) {
    await storage.saveEpicRecord(
      {
        epic,
        documents: seed.documents.filter((document) => document.epicSlug === epic.slug),
        threads: seed.threads.filter((thread) => thread.epicSlug === epic.slug),
        agentEdits: seed.agentEdits.filter((notice) => notice.epicSlug === epic.slug),
        questions: seed.questions.filter((questions) => questions.epicSlug === epic.slug),
        agentRequests: seed.agentRequests[epic.slug] ?? [],
      },
      { kind: 'create-new' },
    )
  }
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

interface TimedStep {
  readonly timing: StepTiming
  readonly startedAt: Date
  /** Null while the step works or waits. */
  readonly endedAt: Date | null
}

function timedStepsOf(run: ExecutionRunSummary, startedAt: Date): readonly TimedStep[] {
  return run.steps.map((timing, index) => {
    const earlierSeconds = run.steps
      .slice(0, index)
      .reduce((total, earlier) => total + earlier.durationSeconds, 0)
    const start = new Date(startedAt.getTime() + earlierSeconds * 1000)
    return {
      timing,
      startedAt: start,
      endedAt:
        timing.status === 'completed'
          ? new Date(start.getTime() + timing.durationSeconds * 1000)
          : null,
    }
  })
}

/** The wait of a run with its conversations. The factory keeps the resolved ones in their order. */
function suspendPayloadOf(run: ExecutionRunSummary): RecordedStep['suspendPayload'] {
  if (run.waitsFor === undefined) {
    return undefined
  }
  const { kind, replies, version } = run.waitsFor
  const resolved = run.conversations.filter((conversation) => conversation.resolved)
  return {
    kind,
    replies,
    version,
    conversations: [
      ...run.conversations.filter((conversation) => !conversation.resolved),
      ...resolved.toReversed(),
    ],
  }
}

/** The steps of the run itself. The rounds of its review are runs of their own. */
function buildStepsOf(
  run: ExecutionRunSummary,
  timedSteps: readonly TimedStep[],
): readonly RecordedStep[] {
  const suspendPayload = suspendPayloadOf(run)
  return timedSteps.flatMap(({ timing, startedAt, endedAt }): readonly RecordedStep[] => {
    const times = { startedAt, endedAt, ...(endedAt === null ? { suspendPayload } : {}) }
    switch (timing.step) {
      case 'setup':
        return [
          {
            name: 'prepare-branch',
            ...times,
            ...(run.worktree === undefined
              ? {}
              : { output: { worktreePath: `/demo/${run.worktree}` } }),
          },
        ]
      case 'plan':
        return [{ name: 'draft-plan', ...times }]
      case 'implement':
        return [
          { name: 'implement', ...times },
          ...(run.prNumber === undefined || endedAt === null
            ? []
            : [
                {
                  name: 'open-pull-request',
                  startedAt: endedAt,
                  endedAt,
                  output: { pullRequestNumber: run.prNumber, pullRequestUrl: run.prUrl },
                },
              ]),
        ]
      case 'human-review':
        return [{ name: 'mark-ready-for-human', ...times }]
      case 'ai-review':
      case 'fix':
      case 'github-checks':
        return []
    }
  })
}

const EVERYBODY_APPROVED: ReviewRoundRecording['results'] = {
  'architecture-review': 'APPROVED',
  'code-review': 'APPROVED',
  'bug-scanner': 'APPROVED',
  'task-check': 'APPROVED',
}

const RESULT_BY_VERDICT: Readonly<Record<ReviewerVerdict['status'], ReviewerResult>> = {
  passed: 'APPROVED',
  findings: 'OPEN_FEEDBACK',
  waiting: undefined,
  pending: undefined,
}

/** The example run has only the verdicts of its newest round. */
function resultsOf(run: ExecutionRunSummary): ReviewRoundRecording['results'] {
  return Object.fromEntries(
    run.verdicts
      .filter((verdict) => verdict.reviewer !== 'coderabbit')
      .map((verdict) => [
        REVIEWER_IN_WORKFLOW[verdict.reviewer],
        RESULT_BY_VERDICT[verdict.status],
      ]),
  )
}

/** The workflow has its own words for how a finding ended. */
const OUTCOME_BY_STATUS = {
  fixed: 'addressed',
  'partly-fixed': 'partly-addressed',
  'not-fixed': 'not-addressed',
} as const

function recordedFindingOf(finding: ReviewFinding): RecordedFinding {
  const { reviewer, place, problem, status, fix, url } = finding
  const [file, line] = place?.split(':') ?? []
  return {
    reviewer,
    file: file ?? null,
    line: line === undefined ? null : Number(line),
    summary: problem,
    commentId: Number(url.split(/\D+/u).at(-1)),
    inThread: url.includes('#discussion_r'),
    ...(status === 'open' || fix === undefined
      ? {}
      : { fix: { outcome: OUTCOME_BY_STATUS[status], response: fix } }),
  }
}

function reviewRoundsOf(
  run: ExecutionRunSummary,
  runId: string,
  timedSteps: readonly TimedStep[],
): readonly ReviewRoundRecording[] {
  const reviews = timedSteps.filter(({ timing }) => timing.step === 'ai-review')
  return reviews.map((review, index) => {
    const isNewest = index === reviews.length - 1
    const next = timedSteps[timedSteps.indexOf(review) + 1]
    return {
      runId,
      round: index + 1,
      startedAt: review.startedAt,
      reviewedAt: review.endedAt,
      results: isNewest
        ? resultsOf(run)
        : { ...EVERYBODY_APPROVED, 'code-review': 'OPEN_FEEDBACK' },
      pullRequestUrl: String(run.prUrl),
      findings:
        review.endedAt === null
          ? undefined
          : run.reviewFindings
              .filter(({ foundIn }) => foundIn === review.timing.label)
              .map(recordedFindingOf),
      ...(next?.timing.step === 'fix' ? { fix: { endedAt: next.endedAt } } : {}),
      ...(isNewest && run.githubChecks?.status === 'passed'
        ? { codeRabbitStatus: 'reviewed', githubChecks: 'passed' }
        : {}),
    }
  })
}

/**
 * The demo runs as if the newest of them did something right now. A run that works without a sign
 * of life for too long counts as failed, so the demo runs can't keep their old dates.
 */
function millisecondsUntilNow(
  run: ExecutionRunSummary,
  runs: readonly ExecutionRunSummary[],
): number {
  const newest = Math.max(...runs.map((each) => Date.parse(each.updatedAt)))
  return Date.now() - (run.status === 'running' ? Date.parse(run.updatedAt) : newest)
}

/** The same run at a later moment. */
function laterBy(run: ExecutionRunSummary, milliseconds: number): ExecutionRunSummary {
  return {
    ...run,
    updatedAt: shifted(run.updatedAt, milliseconds).toISOString(),
    conversations: run.conversations.map((conversation) => ({
      ...conversation,
      messages: conversation.messages.map((message) => ({
        ...message,
        at: shifted(message.at, milliseconds).toISOString(),
      })),
    })),
  }
}

function seedTelemetry(paths: SandboxPaths): void {
  mkdirSync(paths.factoryDirectory, { recursive: true })
  const database = new DatabaseSync(paths.telemetryDatabasePath)
  database.exec(RUN_DATABASE_SCHEMA)
  const seed = createCanonicalTelemetryFixtures()
  for (const example of seed.runs) {
    const shiftMilliseconds = millisecondsUntilNow(example, seed.runs)
    const run = laterBy(example, shiftMilliseconds)
    const runId = `issue-${String(run.issueNumber)}-1`
    const updatedAt = new Date(run.updatedAt)
    const startedAt = new Date(updatedAt.getTime() - run.totalDurationSeconds * 1000)
    const timedSteps = timedStepsOf(run, startedAt)
    recordRun(database, {
      workflowName: 'start-implementation',
      runId,
      status: RUN_STATUS_IN_WORKFLOW[run.status],
      startedAt,
      updatedAt,
      input: { issueNumber: run.issueNumber, attempt: 1, ...run.settings },
      steps: buildStepsOf(run, timedSteps),
      errorMessage: run.failureReason,
    })
    reviewRoundsOf(run, runId, timedSteps).forEach((round) => {
      recordReviewRound(database, round)
    })
    const spansAndTokens = seed.spansByRun[run.runId]
    const toolCalls = seed.toolCallsByRun[run.runId]
    const transcripts = seed.transcriptsByRun[run.runId]
    if (spansAndTokens !== undefined && toolCalls !== undefined && transcripts !== undefined) {
      seedAgentActivity(database, {
        runId,
        startedAt,
        shiftMilliseconds,
        isWorking: run.status === 'running',
        spansAndTokens,
        toolCalls,
        transcripts,
      })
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
