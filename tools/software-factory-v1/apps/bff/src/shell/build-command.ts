import path from 'node:path'
import type {
  RunReply,
  RunRequest,
  RunWork,
} from '@software-factory/execution-telemetry-published-language'
import type { RunCommandsEntrypointInput } from '../features/runs/entrypoint/runs/run-commands-entrypoint'
import { DetachedProcessClient } from '../infra/external-clients/node-process/detached-process-client'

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
    readOnly: options.readOnly,
  }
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
    replyToRun: (number, reply) =>
      runBuildCommand(options, `reply-${String(number)}`, [
        'resume',
        String(number),
        ...argumentsOfReply(reply),
        '--no-input',
      ]),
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
    executablePath: process.execPath,
    args: ['--import', 'tsx', path.resolve(script), ...args],
    environment: { ...process.env, NODE_OPTIONS: '--conditions=@living-architecture/source' },
    logDirectory,
    logName,
    successfulExitCodes: SUCCESSFUL_EXIT_CODES,
  })
  return start.status === 'started' ? {} : { refusal: start.reason }
}

function argumentsOfRequest(request: RunRequest): readonly string[] {
  const { model, observerModel, thinking } = request.settings
  const waitsForNobody = !request.approvals && request.work !== 'review-pull-request'
  return [
    COMMAND_BY_WORK[request.work],
    String(request.number),
    `--model=${model}`,
    `--observer-model=${observerModel}`,
    `--thinking=${thinking}`,
    ...(waitsForNobody ? ['--no-approvals'] : []),
    '--no-input',
  ]
}

function argumentsOfReply(reply: RunReply): readonly string[] {
  switch (reply.kind) {
    case 'approve':
      return ['--approve']
    case 'change':
      return [`--changes=${reply.text}`]
    case 'answer':
      return [`--answer=${reply.text}`]
    case 'continue':
      return []
  }
}
