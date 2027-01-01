import { createHash } from 'node:crypto'
import { setTimeout as pause } from 'node:timers/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { StandInGhJsonFile } from '@software-factory/issue-tracking-use-cases/node'
import { recordReviewCycle } from './run-recording'
import {
  endedStep,
  inDatabase,
  openStep,
  savedRunsOf,
  saveRun,
  StandInFactoryError,
  WORKFLOWS,
  type StandInRun,
  type Workflow,
} from './stand-in-factory-runs'

const EVERYBODY_APPROVES = {
  'architecture-review': 'APPROVED',
  'code-review': 'APPROVED',
  'bug-scanner': 'APPROVED',
  'task-check': 'APPROVED',
}

const WAIT_FOR_PLAN = 'wait-for-plan-approval'
const WAIT_FOR_RESPONSES = 'wait-for-responses-approval'

const NO_RECORDS = {
  issues: [],
  pullRequests: [],
  milestones: [],
  closedMilestones: [],
  branches: [],
  labels: [],
}

/** @riviere-role main */
export interface StandInFactoryOptions {
  readonly databasePath: string
  readonly issuesFilePath: string
  readonly stepMilliseconds: number
  readonly print: (line: string) => void
}

type ExitCode = 0 | 3

interface Wait {
  readonly kind: 'plan' | 'responses'
  readonly text: string
}

/**
 * Does what "pnpm factory" does with the same commands, without a model or GitHub. It records its
 * runs as the real command does, so a sandbox shows a whole build without a cost.
 * @riviere-role main
 */
export async function runStandInFactory(
  argv: readonly string[],
  options: StandInFactoryOptions,
): Promise<ExitCode> {
  const { positionals, values } = parseArgs({
    args: [...argv],
    allowPositionals: true,
    options: {
      model: { type: 'string' },
      'observer-model': { type: 'string' },
      thinking: { type: 'string' },
      'no-approvals': { type: 'boolean', default: false },
      'no-input': { type: 'boolean', default: false },
      approve: { type: 'boolean', default: false },
      changes: { type: 'string' },
      answer: { type: 'string' },
      'seen-run': { type: 'string' },
      'seen-version': { type: 'string' },
    },
  })
  const [command, typedNumber] = positionals
  const number = Number(typedNumber)
  if (command === 'resume') {
    return resume(options, number, {
      changes: values.changes,
      seenRun: values['seen-run'],
      seenVersion: values['seen-version'],
    })
  }
  if (
    command !== 'start-implementation' &&
    command !== 'review-pull-request' &&
    command !== 'address-feedback'
  ) {
    throw new StandInFactoryError(`error: unknown command '${String(command)}'`)
  }
  return start(options, WORKFLOWS[command], number, {
    model: values.model,
    observerModel: values['observer-model'],
    thinking: values.thinking,
    approvals: !values['no-approvals'],
  })
}

async function start(
  options: StandInFactoryOptions,
  workflow: Workflow,
  number: number,
  settings: Readonly<Record<string, unknown>> & { readonly approvals: boolean },
): Promise<ExitCode> {
  const subject = workflow === 'start-implementation' ? 'issue' : 'pull-request'
  const earlier = savedRunsOf(options.databasePath, number).filter((run) =>
    run.runId.startsWith(subject),
  )
  if (earlier.some((run) => run.status === 'running')) {
    throw new StandInFactoryError(`Another factory command already works on ${String(number)}.`)
  }
  const attempt = earlier.length + 1
  const firstRunId = `${subject}-${String(number)}`
  const run: StandInRun = {
    workflow,
    runId: attempt === 1 ? firstRunId : `${firstRunId}-${String(attempt)}`,
    number,
    input: {
      ...(subject === 'issue' ? { issueNumber: number, attempt } : { pullRequestNumber: number }),
      ...settings,
    },
    startedAt: new Date(),
    steps: [],
  }
  options.print(`The run ${run.runId} has started.`)
  switch (workflow) {
    case 'start-implementation': {
      const planned = await work(options, run, ['load-issue', 'draft-plan'])
      return settings.approvals
        ? waitForPerson(options, planned, WAIT_FOR_PLAN, planOf(run, []))
        : build(options, planned)
    }
    case 'review-pull-request':
      return review(options, await work(options, run, ['load-issue']), number)
    case 'address-pull-request-feedback': {
      const proposed = await work(options, run, ['open-pull-request-branch', 'plan-responses'])
      return settings.approvals
        ? waitForPerson(options, proposed, WAIT_FOR_RESPONSES, responsesOf([]))
        : finish(options, proposed)
    }
  }
}

async function resume(
  options: StandInFactoryOptions,
  number: number,
  reply: {
    readonly changes: string | undefined
    readonly seenRun: string | undefined
    readonly seenVersion: string | undefined
  },
): Promise<ExitCode> {
  const run = savedRunsOf(options.databasePath, number).findLast(
    (run) => run.status === 'suspended',
  )
  if (run === undefined) {
    throw new StandInFactoryError(`Nothing waits for you on ${String(number)}.`)
  }
  if (reply.seenRun !== undefined && reply.seenRun !== run.runId) {
    throw new StandInFactoryError(
      `The newest run for ${String(number)} is ${run.runId} now. Look at it before you reply.`,
    )
  }
  if (reply.seenVersion !== undefined && reply.seenVersion !== run.waitVersion) {
    throw new StandInFactoryError(
      `The run ${run.runId} waits for something else now. Look at it before you reply.`,
    )
  }
  options.print(`The run ${run.runId} continues.`)
  const waitedForPlan = run.workflow === 'start-implementation'
  if (reply.changes !== undefined) {
    const changed = await work(options, run, [waitedForPlan ? 'draft-plan' : 'plan-responses'])
    return waitedForPlan
      ? waitForPerson(options, changed, WAIT_FOR_PLAN, planOf(run, [reply.changes]))
      : waitForPerson(options, changed, WAIT_FOR_RESPONSES, responsesOf([reply.changes]))
  }
  return waitedForPlan ? build(options, run) : finish(options, run)
}

async function build(options: StandInFactoryOptions, run: StandInRun): Promise<ExitCode> {
  const built = await work(options, run, ['implement'])
  const pullRequest = openPullRequest(options, run.number)
  const opened = {
    ...built,
    steps: [...built.steps, endedStep('open-pull-request', pullRequest)],
  }
  return review(options, opened, pullRequest.pullRequestNumber)
}

async function review(
  options: StandInFactoryOptions,
  run: StandInRun,
  pullRequestNumber: number,
): Promise<ExitCode> {
  const startedAt = new Date()
  saveRun(
    options.databasePath,
    { ...run, steps: [...run.steps, openStep('review-cycle')] },
    'running',
  )
  inDatabase(options.databasePath, (database) => {
    recordReviewCycle(database, {
      runId: run.runId,
      cycleNumber: 1,
      startedAt,
      endedAt: null,
      results: EVERYBODY_APPROVES,
      codeRabbitStatus: undefined,
    })
  })
  await pause(options.stepMilliseconds)
  inDatabase(options.databasePath, (database) => {
    recordReviewCycle(database, {
      runId: run.runId,
      cycleNumber: 1,
      startedAt,
      endedAt: new Date(),
      results: EVERYBODY_APPROVES,
      codeRabbitStatus: 'reviewed',
      githubChecks: 'passed',
    })
  })
  options.print(`Every reviewer approved pull request ${String(pullRequestNumber)}.`)
  return finish(options, {
    ...run,
    steps: [...run.steps, { ...endedStep('review-cycle'), startedAt }],
  })
}

function finish(options: StandInFactoryOptions, run: StandInRun): ExitCode {
  saveRun(
    options.databasePath,
    { ...run, steps: [...run.steps, endedStep('mark-ready-for-human')] },
    'success',
  )
  options.print(`The run ${run.runId} has finished.`)
  return 0
}

function waitForPerson(
  options: StandInFactoryOptions,
  run: StandInRun,
  stepName: string,
  wait: Wait,
): ExitCode {
  saveRun(
    options.databasePath,
    {
      ...run,
      steps: [
        ...run.steps,
        {
          ...openStep(stepName),
          suspendPayload: {
            ...wait,
            replies: ['approve', 'change'],
            version: createHash('sha256').update(wait.text).digest('hex').slice(0, 8),
          },
        },
      ],
    },
    'suspended',
  )
  options.print(`The run ${run.runId} waits for you.`)
  return 3
}

/** Works through the steps one after the other, and records each one when it starts and ends. */
async function work(
  options: StandInFactoryOptions,
  run: StandInRun,
  stepNames: readonly string[],
): Promise<StandInRun> {
  const [stepName, ...later] = stepNames
  if (stepName === undefined) {
    return run
  }
  const step = openStep(stepName)
  saveRun(options.databasePath, { ...run, steps: [...run.steps, step] }, 'running')
  await pause(options.stepMilliseconds)
  const worked = { ...run, steps: [...run.steps, { ...step, endedAt: new Date() }] }
  saveRun(options.databasePath, worked, 'running')
  return work(options, worked, later)
}

function openPullRequest(
  options: StandInFactoryOptions,
  issueNumber: number,
): { readonly pullRequestNumber: number; readonly pullRequestUrl: string } {
  const store = new StandInGhJsonFile(options.issuesFilePath, NO_RECORDS)
  const records = store.read()
  const issue = records.issues.find((candidate) => candidate.number === issueNumber)
  const pullRequestNumber =
    Math.max(
      ...records.issues.map((candidate) => candidate.number),
      ...records.pullRequests.map((candidate) => candidate.number),
    ) + 1
  const url = `https://github.com/living-architecture/living-architecture/pull/${String(pullRequestNumber)}`
  store.write({
    ...records,
    pullRequests: [
      ...records.pullRequests,
      {
        number: pullRequestNumber,
        title: issue?.title ?? `Build issue ${String(issueNumber)}`,
        state: 'OPEN',
        isDraft: false,
        url,
        reviewDecision: 'REVIEW_REQUIRED',
        closingIssuesReferences: [{ number: issueNumber }],
        updatedAt: new Date().toISOString(),
      },
    ],
  })
  return { pullRequestNumber, pullRequestUrl: url }
}

function planOf(run: StandInRun, changes: readonly string[]): Wait {
  return {
    kind: 'plan',
    text: [
      `## Plan for issue #${String(run.number)}`,
      '',
      '1. Add the behaviour to the domain model, with its tests.',
      '2. Use it from the command.',
      '3. Update the documentation.',
      ...changes.flatMap((change) => ['', `**Changed because you wrote:** ${change}`]),
    ].join('\n'),
  }
}

function responsesOf(changes: readonly string[]): Wait {
  return {
    kind: 'responses',
    text: [
      '## Responses to the open comments',
      '',
      '- **"This name is vague."** Fixed: the function is now called `hashOfPackage`.',
      '- **"Add a test for an empty package."** Fixed: the test is there.',
      ...changes.flatMap((change) => ['', `**Changed because you wrote:** ${change}`]),
    ].join('\n'),
  }
}

async function runFromCommandLine(): Promise<void> {
  const databasePath = process.env['STAND_IN_FACTORY_DATABASE']
  const issuesFilePath = process.env['STAND_IN_FACTORY_ISSUES']
  if (databasePath === undefined || issuesFilePath === undefined) {
    throw new StandInFactoryError(
      'The stand-in for the factory needs STAND_IN_FACTORY_DATABASE and STAND_IN_FACTORY_ISSUES.',
    )
  }
  process.exitCode = await runStandInFactory(process.argv.slice(2), {
    databasePath,
    issuesFilePath,
    stepMilliseconds: Number(process.env['STAND_IN_FACTORY_STEP_MS'] ?? 1500),
    print: (line) => {
      process.stdout.write(`${line}\n`)
    },
  })
}

if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  runFromCommandLine().catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
    process.exitCode = 1
  })
}
