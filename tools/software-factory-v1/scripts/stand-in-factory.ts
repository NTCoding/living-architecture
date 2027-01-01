import { setTimeout as pause } from 'node:timers/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import type { RecordedStep, ReviewRoundRecording } from './run-recording'
import {
  afterReply,
  isSettled,
  parseWait,
  requireFit,
  waitForFixes,
  waitForPlan,
  type StandInReply,
  type StandInWait,
} from './stand-in-conversations'
import {
  endedStep,
  openStep,
  savedRunsOf,
  saveRun,
  splitAtWait,
  StandInFactoryError,
  WORKFLOWS,
  type SavedStandInRun,
  type StandInRun,
  type Workflow,
} from './stand-in-factory-runs'
import { openStandInPullRequest } from './stand-in-pull-request'
import {
  EVERYBODY_APPROVES,
  FINDINGS,
  reviewRound,
  saveRound,
  type StandInFactoryOptions,
} from './stand-in-review'

const APPROVAL_OF_PLAN = 'wait-for-plan-approval'
const APPROVAL_OF_RESPONSES = 'wait-for-responses-approval'
const REVIEW = 'review-cycle'

const MODELS = [
  'opencode-go/claude-haiku-5-5',
  'opencode-go/deepseek-v4-pro',
  'opencode-go/deepseek-v4.1-flash',
  'opencode-go/glm-5.3',
  'opencode-go/glm-5.3-flash',
  'opencode-go/gpt-6-luna',
  'opencode-go/grok-4.7',
  'opencode-go/kimi-k2.7-code',
  'opencode-go/kimi-k3',
  'opencode-go/mimo-v2.6-flash',
  'opencode-go/mimo-v2.6-pro',
  'opencode-go/minimax-m3',
  'opencode-go/qwen3.8-flash',
  'opencode-go/qwen3.8-max',
  'zai/glm-5.3',
  'zai/glm-5.3-air',
]

type ExitCode = 0 | 3

interface SeenRun {
  readonly runId: string | undefined
  readonly version: string | undefined
}

/**
 * Does what "pnpm factory" does with the same commands, without a model or GitHub. It records its
 * runs as the real command does, so a sandbox shows the whole work on a ticket without a cost.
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
      'no-plan-approval': { type: 'boolean', default: false },
      'no-fix-approval': { type: 'boolean', default: false },
      'no-input': { type: 'boolean', default: false },
      approve: { type: 'boolean', default: false },
      answer: { type: 'string' },
      conversation: { type: 'string' },
      skip: { type: 'boolean', default: false },
      'seen-run': { type: 'string' },
      'seen-version': { type: 'string' },
    },
  })
  const [command, typedNumber] = positionals
  const number = Number(typedNumber)
  switch (command) {
    case 'models':
      MODELS.forEach((model) => {
        options.print(model)
      })
      return 0
    case 'resume':
      return resume(options, number, replyOf(values), {
        runId: values['seen-run'],
        version: values['seen-version'],
      })
    case 'start-implementation':
    case 'review-pull-request':
    case 'address-feedback':
      return start(options, WORKFLOWS[command], number, {
        model: values.model,
        observerModel: values['observer-model'],
        thinking: values.thinking,
        planApproval: !values['no-plan-approval'],
        fixApproval: !values['no-fix-approval'],
      })
    default:
      throw new StandInFactoryError(`error: unknown command '${String(command)}'`)
  }
}

function replyOf(values: {
  readonly approve: boolean
  readonly skip: boolean
  readonly answer?: string | undefined
  readonly conversation?: string | undefined
}): StandInReply {
  if (values.answer !== undefined) {
    const { answer, conversation } = values
    return {
      kind: 'answer',
      answer,
      conversation: conversation === undefined ? null : Number(conversation),
    }
  }
  if (values.approve) {
    return { kind: 'approve' }
  }
  return { kind: values.skip ? 'skip' : 'continue' }
}

async function start(
  options: StandInFactoryOptions,
  workflow: Workflow,
  number: number,
  settings: Readonly<Record<string, unknown>> & {
    readonly planApproval: boolean
    readonly fixApproval: boolean
  },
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
      const prepared = await work(options, run, 'prepare-branch', {
        worktreePath: `/demo/.factory/worktrees/issue-${String(number)}`,
      })
      const planned = await work(options, prepared, 'draft-plan')
      return settings.planApproval
        ? waitForPerson(options, planned, openStep(APPROVAL_OF_PLAN), waitForPlan(number))
        : implement(options, planned)
    }
    case 'review-pull-request':
      return reviewAgain(options, run)
    case 'address-pull-request-feedback': {
      const opened = await work(options, run, 'open-pull-request-branch')
      const collected = await work(options, opened, 'collect-feedback', findingsOf(FINDINGS))
      return settings.fixApproval
        ? waitForPerson(options, collected, openStep(APPROVAL_OF_RESPONSES), waitForFixes())
        : addressComments(options, collected)
    }
  }
}

function findingsOf(count: number): Readonly<Record<string, unknown>> {
  return { findings: Array.from({ length: count }, () => ({})) }
}

function runThatWaits(
  options: StandInFactoryOptions,
  number: number,
  seen: SeenRun,
): SavedStandInRun {
  const run = savedRunsOf(options.databasePath, number).findLast(
    (candidate) => candidate.status === 'suspended',
  )
  if (run === undefined) {
    throw new StandInFactoryError(`Nothing waits for you on ${String(number)}.`)
  }
  if (seen.runId !== undefined && seen.runId !== run.runId) {
    throw new StandInFactoryError(
      `The newest run for ${String(number)} is ${run.runId} now. Look at it before you reply.`,
    )
  }
  const { version } = parseWait(splitAtWait(run).waiting.suspendPayload)
  if (seen.version !== undefined && seen.version !== version) {
    throw new StandInFactoryError(
      `The run ${run.runId} waits for something else now. Look at it before you reply.`,
    )
  }
  return run
}

async function resume(
  options: StandInFactoryOptions,
  number: number,
  reply: StandInReply,
  seen: SeenRun,
): Promise<ExitCode> {
  const run = runThatWaits(options, number, seen)
  const { waiting, before } = splitAtWait(run)
  const wait = parseWait(waiting.suspendPayload)
  requireFit(wait, reply)
  const repliedAt = new Date()
  options.print(`The run ${run.runId} continues.`)
  saveRun(
    options.databasePath,
    {
      ...run,
      steps: [...before, { ...waiting, resumed: { payload: { ...reply }, at: repliedAt } }],
    },
    'running',
  )
  await pause(options.stepMilliseconds)
  const heard = afterReply(wait, reply, repliedAt)
  return isSettled(heard)
    ? carryOn(options, { ...run, steps: before }, waiting, heard)
    : waitForPerson(options, { ...run, steps: before }, waiting, heard)
}

/** A step that settles conversations writes down all the ones that were settled before too. */
function settledBefore(run: StandInRun): readonly unknown[] {
  const settled = run.steps.findLast((step) => step.output?.['conversations'] !== undefined)
  const conversations = settled?.output?.['conversations']
  return Array.isArray(conversations) ? conversations : []
}

/** What comes after the step that waited. */
async function carryOn(
  options: StandInFactoryOptions,
  run: StandInRun,
  waited: RecordedStep,
  { conversations }: StandInWait,
): Promise<ExitCode> {
  const settled: RecordedStep = {
    name: waited.name,
    startedAt: waited.startedAt,
    endedAt: new Date(),
    output: { conversations: [...settledBefore(run), ...conversations] },
  }
  const settledRun = { ...run, steps: [...run.steps, settled] }
  switch (waited.name) {
    case REVIEW:
      return fixAndReviewAgain(options, run, settled)
    case APPROVAL_OF_RESPONSES:
      return addressComments(options, settledRun)
    case APPROVAL_OF_PLAN:
      return implement(options, settledRun)
    default:
      return openPullRequest(options, settledRun)
  }
}

async function implement(options: StandInFactoryOptions, run: StandInRun): Promise<ExitCode> {
  return openPullRequest(options, await work(options, run, 'implement'))
}

async function openPullRequest(options: StandInFactoryOptions, run: StandInRun): Promise<ExitCode> {
  const opened = openStandInPullRequest(options.issuesFilePath, run.number)
  const inReview = { ...run, steps: [...run.steps, endedStep('open-pull-request', opened)] }
  const review = openStep(REVIEW)
  const round: Omit<ReviewRoundRecording, 'reviewedAt'> = {
    runId: run.runId,
    round: 1,
    startedAt: review.startedAt,
    results: { ...EVERYBODY_APPROVES, 'code-review': 'OPEN_FEEDBACK' },
    findings: FINDINGS,
  }
  await reviewRound(options, inReview, review, round)
  if (run.input['fixApproval'] === true) {
    const wait = waitForFixes()
    saveRound(options, { ...round, reviewedAt: new Date(), suspendPayload: { ...wait } })
    return waitForPerson(options, inReview, review, wait)
  }
  return fixAndReviewAgain(options, inReview, review)
}

async function fixAndReviewAgain(
  options: StandInFactoryOptions,
  run: StandInRun,
  review: RecordedStep,
): Promise<ExitCode> {
  const fixed: RecordedStep = { ...review, endedAt: null }
  const first: ReviewRoundRecording = {
    runId: run.runId,
    round: 1,
    startedAt: review.startedAt,
    reviewedAt: new Date(review.startedAt.getTime() + options.stepMilliseconds),
    results: { ...EVERYBODY_APPROVES, 'code-review': 'OPEN_FEEDBACK' },
    findings: FINDINGS,
  }
  saveRun(options.databasePath, { ...run, steps: [...run.steps, fixed] }, 'running')
  saveRound(options, { ...first, fix: { fixed: FINDINGS, endedAt: null } })
  await pause(options.stepMilliseconds)
  saveRound(options, { ...first, fix: { fixed: FINDINGS, endedAt: new Date() } })
  await reviewRound(options, run, fixed, {
    runId: run.runId,
    round: 2,
    startedAt: new Date(),
    results: EVERYBODY_APPROVES,
    codeRabbitStatus: 'reviewed',
    githubChecks: 'passed',
    findings: 0,
  })
  options.print('Every reviewer approved the pull request.')
  return finish(options, { ...run, steps: [...run.steps, { ...review, endedAt: new Date() }] })
}

/** A review that the person asked for has its reviewers in the run itself. */
async function reviewAgain(options: StandInFactoryOptions, run: StandInRun): Promise<ExitCode> {
  const opened = await work(options, run, 'open-pull-request-review')
  const reviewed = await work(options, opened, 'code-review', {
    verdicts: [{ status: 'APPROVED' }],
  })
  return finish(options, {
    ...reviewed,
    steps: [
      ...reviewed.steps,
      endedStep('collect-verdicts', { reviewerStatuses: EVERYBODY_APPROVES }),
      endedStep('publish-review-findings', findingsOf(0)),
    ],
  })
}

async function addressComments(options: StandInFactoryOptions, run: StandInRun): Promise<ExitCode> {
  const resolutions = Array.from({ length: FINDINGS }, () => ({ outcome: 'addressed' }))
  return finish(options, await work(options, run, 'address-feedback', { resolutions }))
}

function finish(options: StandInFactoryOptions, run: StandInRun): ExitCode {
  const last = run.workflow === 'start-implementation' ? [endedStep('mark-ready-for-human')] : []
  saveRun(options.databasePath, { ...run, steps: [...run.steps, ...last] }, 'success')
  options.print(`The run ${run.runId} has finished.`)
  return 0
}

function waitForPerson(
  options: StandInFactoryOptions,
  run: StandInRun,
  waiting: RecordedStep,
  wait: StandInWait,
): ExitCode {
  const { name, startedAt } = waiting
  saveRun(
    options.databasePath,
    { ...run, steps: [...run.steps, { name, startedAt, endedAt: null, suspendPayload: wait }] },
    'suspended',
  )
  options.print(`The run ${run.runId} waits for you.`)
  return 3
}

/** Records the step when it starts and again when it ends. */
async function work(
  options: StandInFactoryOptions,
  run: StandInRun,
  stepName: string,
  output?: Readonly<Record<string, unknown>>,
): Promise<StandInRun> {
  const step = openStep(stepName)
  saveRun(options.databasePath, { ...run, steps: [...run.steps, step] }, 'running')
  await pause(options.stepMilliseconds)
  const worked = { ...run, steps: [...run.steps, { ...step, endedAt: new Date(), output }] }
  saveRun(options.databasePath, worked, 'running')
  return worked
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
