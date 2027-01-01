import { stripVTControlCharacters } from 'node:util'
import { z } from 'zod'
import type { CommandOutput, CommandRequest } from '../process/run-command'
import { ghOutput, toGithubCommand } from './github'

const CHECK_RUN_SCHEMA = z.object({
  __typename: z.literal('CheckRun'),
  name: z.string(),
  workflowName: z.string(),
  status: z.string(),
  conclusion: z.string(),
  startedAt: z.string(),
  detailsUrl: z.string(),
})

const STATUS_SCHEMA = z.object({
  __typename: z.literal('StatusContext'),
  context: z.string(),
  state: z.string(),
  startedAt: z.string(),
  targetUrl: z.string(),
})

const CHECKS_SCHEMA = z.object({
  headRefOid: z.string(),
  mergeable: z.string(),
  statusCheckRollup: z.array(z.discriminatedUnion('__typename', [CHECK_RUN_SCHEMA, STATUS_SCHEMA])),
})

const REPORT_SCHEMA = z.object({
  check_runs: z.array(
    z.object({
      id: z.number().int().positive(),
      output: z.object({ title: z.string().nullable(), summary: z.string().nullable() }),
    }),
  ),
})

const ANNOTATIONS_SCHEMA = z.array(
  z.object({ path: z.string(), start_line: z.number(), message: z.string() }),
)

const CONCLUSIONS_THAT_PASS = ['SUCCESS', 'NEUTRAL', 'SKIPPED']

const JOB_ADDRESS = /\/actions\/runs\/(\d+)\/job\/(\d+)/

/** The name of the job, the name of the step and the time come before the text of a log line. */
const LOG_LINE_START = /^[^\t]*\t[^\t]*\t\S* ?/

const ERROR_LINE = '##[error]'

/** @riviere-role external-client-model */
export interface GithubCheck {
  readonly name: string
  readonly state: 'running' | 'passed' | 'failed'
  readonly url: string
}

/** @riviere-role external-client-model */
export interface GithubPullRequestChecks {
  /** Whether the pull request can't be merged into its base branch. */
  readonly hasConflicts: boolean
  readonly checks: readonly GithubCheck[]
}

type RunCommand = (request: CommandRequest) => Promise<CommandOutput>

type StartedCheck = GithubCheck & { readonly key: string; readonly startedAt: string }

/**
 * The checks of a commit. There are none while the commit isn't the newest one of its pull request.
 *
 * @riviere-role external-client-service
 */
export async function readGithubPullRequestChecks(
  runCommand: RunCommand,
  request: {
    readonly workingDirectory: string
    readonly pullRequestNumber: number
    readonly commitSha: string
  },
): Promise<GithubPullRequestChecks> {
  const output = await ghOutput(runCommand, {
    workingDirectory: request.workingDirectory,
    arguments: [
      'pr',
      'view',
      String(request.pullRequestNumber),
      '--json',
      'headRefOid,mergeable,statusCheckRollup',
    ],
  })
  const { headRefOid, mergeable, statusCheckRollup } = CHECKS_SCHEMA.parse(JSON.parse(output))
  if (headRefOid !== request.commitSha) return { hasConflicts: false, checks: [] }
  return {
    hasConflicts: mergeable === 'CONFLICTING',
    checks: newestOfEach(statusCheckRollup.map((check) => startedCheck(check))).map(
      ({ name, state, url }) => ({ name, state, url }),
    ),
  }
}

/**
 * What GitHub knows about a failure: the end of the log of a job, or what another service reported.
 * It is empty when GitHub has nothing, because a log disappears after a while.
 *
 * @riviere-role external-client-service
 */
export async function readGithubCheckLog(
  runCommand: RunCommand,
  request: {
    readonly workingDirectory: string
    readonly commitSha: string
    readonly check: { readonly name: string; readonly url: string }
  },
): Promise<string> {
  const { workingDirectory, commitSha, check } = request
  const jobId = JOB_ADDRESS.exec(check.url)?.[2]
  if (jobId !== undefined) {
    const log = await runCommand(
      toGithubCommand({
        workingDirectory,
        arguments: ['run', 'view', '--job', jobId, '--log-failed'],
      }),
    )
    return log.exitCode === 0 ? textUntilTheError(log.stdout) : ''
  }
  const reports = REPORT_SCHEMA.parse(
    JSON.parse(
      await ghOutput(runCommand, {
        workingDirectory,
        arguments: [
          'api',
          `repos/{owner}/{repo}/commits/${commitSha}/check-runs?check_name=${encodeURIComponent(check.name)}`,
        ],
      }),
    ),
  )
  const [report] = reports.check_runs
  if (report === undefined) return ''
  const annotations = ANNOTATIONS_SCHEMA.parse(
    JSON.parse(
      await ghOutput(runCommand, {
        workingDirectory,
        arguments: ['api', `repos/{owner}/{repo}/check-runs/${String(report.id)}/annotations`],
      }),
    ),
  )
  return [
    report.output.title,
    ...annotations.map(
      ({ path, start_line: line, message }) => `${path}:${String(line)} ${message}`,
    ),
    report.output.summary,
  ]
    .filter((part) => part !== null && part !== '')
    .join('\n')
}

/**
 * Starts the failed jobs of GitHub Actions again. Only the other services can repeat their own
 * checks. A job that GitHub doesn't start again stays red, so the run finds out by itself.
 *
 * @riviere-role external-client-service
 */
export async function rerunGithubFailedJobs(
  runCommand: RunCommand,
  request: { readonly workingDirectory: string; readonly urls: readonly string[] },
): Promise<void> {
  const workflowRuns = new Set(request.urls.flatMap((url) => JOB_ADDRESS.exec(url)?.[1] ?? []))
  for (const workflowRun of workflowRuns) {
    await runCommand(
      toGithubCommand({
        workingDirectory: request.workingDirectory,
        arguments: ['run', 'rerun', workflowRun, '--failed'],
      }),
    )
  }
}

function startedCheck(
  check: z.infer<typeof CHECKS_SCHEMA>['statusCheckRollup'][number],
): StartedCheck {
  switch (check.__typename) {
    case 'CheckRun':
      return {
        key: `${check.workflowName} ${check.name}`,
        name: check.name,
        state: stateOfRun(check),
        url: check.detailsUrl,
        startedAt: check.startedAt,
      }
    case 'StatusContext':
      return {
        key: check.context,
        name: check.context,
        state: stateOfStatus(check.state),
        url: check.targetUrl,
        startedAt: check.startedAt,
      }
  }
}

/** A workflow that started twice has an older result too, which doesn't count any more. */
function newestOfEach(checks: readonly StartedCheck[]): readonly StartedCheck[] {
  return checks.filter(
    (check) =>
      !checks.some((other) => other.key === check.key && other.startedAt > check.startedAt),
  )
}

function stateOfRun({
  status,
  conclusion,
}: {
  readonly status: string
  readonly conclusion: string
}): GithubCheck['state'] {
  if (status !== 'COMPLETED') return 'running'
  return CONCLUSIONS_THAT_PASS.includes(conclusion) ? 'passed' : 'failed'
}

function stateOfStatus(state: string): GithubCheck['state'] {
  if (state === 'PENDING' || state === 'EXPECTED') return 'running'
  return state === 'SUCCESS' ? 'passed' : 'failed'
}

/** GitHub cleans up after the step that failed, and nobody needs to read that part. */
function textUntilTheError(log: string): string {
  const lines = stripVTControlCharacters(log)
    .split('\n')
    .map((line) => line.replace(LOG_LINE_START, ''))
  const lastError = lines.findLastIndex((line) => line.startsWith(ERROR_LINE))
  return (lastError === -1 ? lines : lines.slice(0, lastError + 1)).join('\n').trim()
}
