import path from 'node:path'
import type {
  RunReplyRequest,
  RunRequest,
  RunWork,
} from '@software-factory/execution-telemetry-published-language'
import type { RunCommandsEntrypointInput } from '../features/runs/entrypoint/runs/run-commands-entrypoint'
import { DetachedProcessClient } from '../infra/external-clients/node-process/detached-process-client'
import type { DetachedProcessCommand } from '../infra/external-clients/node-process/detached-process-model'
import { FinishedProcessClient } from '../infra/external-clients/node-process/finished-process-client'

const COMMAND_BY_WORK: Readonly<Record<RunWork, string>> = {
  'build-issue': 'start-implementation',
  'review-pull-request': 'review-pull-request',
  'address-feedback': 'address-feedback',
}

/** The command stops with 0 when a run ends, and with 3 when a run waits for a person. */
const SUCCESSFUL_EXIT_CODES = [0, 3]

const NO_BUILD_COMMAND = 'This factory was started without a command that builds tickets.'

interface BuildCommandOptions {
  /** The script behind "pnpm factory", or undefined when nothing may be built. */
  readonly script: string | undefined
  readonly logDirectory: string
}

/** @riviere-role main */
export function composeRunCommands(
  options: BuildCommandOptions & { readonly readOnly: boolean },
  assignIssueToMe: (issueNumber: number) => Promise<void>,
): RunCommandsEntrypointInput {
  const { startRun, replyToRun } = composeBuildCommand(options)
  return {
    startRun: async (request) => {
      const start = await startRun(request)
      if (start.refusal !== undefined || request.work !== 'build-issue') {
        return start
      }
      try {
        await assignIssueToMe(request.number)
        return start
      } catch (error) {
        return {
          notice: `The run started, but issue #${String(request.number)} isn't assigned to you on GitHub. ${String(error)}`,
        }
      }
    },
    replyToRun,
    listModels: rememberingModels(() => listModels(options)),
    readOnly: options.readOnly,
  }
}

type ListedModels = Awaited<ReturnType<RunCommandsEntrypointInput['listModels']>>

/** The keys of the factory stay the same until somebody starts it again, and so do its models. */
function rememberingModels(
  list: RunCommandsEntrypointInput['listModels'],
): RunCommandsEntrypointInput['listModels'] {
  const remembered = new Map<'models', ListedModels>()
  return async () => {
    const answer = remembered.get('models') ?? (await list())
    if (answer.status === 'listed') {
      remembered.set('models', answer)
    }
    return answer
  }
}

async function listModels({ script }: BuildCommandOptions): Promise<ListedModels> {
  if (script === undefined) {
    return { status: 'refused', refusal: NO_BUILD_COMMAND }
  }
  const printed = await new FinishedProcessClient().run(factoryCommand(script, ['models']))
  return printed.status === 'finished'
    ? { status: 'listed', models: printed.lines }
    : { status: 'refused', refusal: printed.reason }
}

function composeBuildCommand(
  options: BuildCommandOptions,
): Pick<RunCommandsEntrypointInput, 'startRun' | 'replyToRun'> {
  return {
    startRun: (request) =>
      runBuildCommand(
        options,
        `${request.work}-${String(request.number)}`,
        argumentsOfRequest(request),
      ),
    replyToRun: (request) =>
      runBuildCommand(options, `reply-${String(request.seen.number)}`, argumentsOfReply(request)),
  }
}

function factoryCommand(
  script: string,
  args: readonly string[],
): Pick<DetachedProcessCommand, 'executablePath' | 'args' | 'environment'> {
  return {
    executablePath: process.execPath,
    args: ['--import', 'tsx', path.resolve(script), ...args],
    environment: { ...process.env, NODE_OPTIONS: '--conditions=@living-architecture/source' },
  }
}

async function runBuildCommand(
  { script, logDirectory }: BuildCommandOptions,
  logName: string,
  args: readonly string[],
): Promise<{ readonly refusal?: string }> {
  if (script === undefined) {
    return { refusal: NO_BUILD_COMMAND }
  }
  const start = await new DetachedProcessClient().start({
    ...factoryCommand(script, args),
    logDirectory,
    logName,
    successfulExitCodes: SUCCESSFUL_EXIT_CODES,
  })
  return start.status === 'started' ? {} : { refusal: start.reason }
}

function argumentsOfRequest(request: RunRequest): readonly string[] {
  const { model, observerModel, thinking } = request.settings
  return [
    COMMAND_BY_WORK[request.work],
    String(request.number),
    `--model=${model}`,
    `--observer-model=${observerModel}`,
    `--thinking=${thinking}`,
    ...skippedApprovalsOf(request),
    '--no-input',
  ]
}

/** A review of a pull request changes nothing, so nobody approves anything in it. */
function skippedApprovalsOf({ work, approvals }: RunRequest): readonly string[] {
  const withoutPlan = approvals.plan ? [] : ['--no-plan-approval']
  const withoutFixes = approvals.fixes ? [] : ['--no-fix-approval']
  switch (work) {
    case 'build-issue':
      return [...withoutPlan, ...withoutFixes]
    case 'address-feedback':
      return withoutFixes
    case 'review-pull-request':
      return []
  }
}

/** The command refuses the reply when the run waits for something newer than what the person saw. */
function argumentsOfReply({ seen, reply }: RunReplyRequest): readonly string[] {
  return [
    'resume',
    String(seen.number),
    ...wordsOfReply(reply),
    `--seen-run=${seen.runId}`,
    ...(seen.version === undefined ? [] : [`--seen-version=${seen.version}`]),
    '--no-input',
  ]
}

function wordsOfReply(reply: RunReplyRequest['reply']): readonly string[] {
  switch (reply.kind) {
    case 'approve':
      return ['--approve']
    case 'answer':
      return [`--answer=${reply.text}`, `--conversation=${String(reply.conversation)}`]
    case 'skip':
      return ['--skip']
    case 'continue':
      return []
  }
}
