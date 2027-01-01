import type { FactoryRuns } from '@living-architecture/dev-workflow-v3-use-cases/queries/factory-runs'
import type { TextOutput } from '../../../../infra/cli/presentation/text-output'

type WaitingRun = FactoryRuns['runs'][number]

/** @riviere-role cli-output-formatter */
export function formatWaitingRuns(waiting: Pick<FactoryRuns, 'runs'>): TextOutput {
  if (waiting.runs.length === 0) return { text: 'No run needs your reply.', exitCode: 0 }
  return { text: waiting.runs.map((run) => describe(run)).join('\n'), exitCode: 0 }
}

function describe(run: WaitingRun): string {
  if (run.status === 'stopped') {
    return [
      `${run.runId} stopped before it finished, because its process is gone. It started at ${run.startedAt}.`,
      `  Continue it:  pnpm factory resume ${String(run.number)}`,
    ].join('\n')
  }
  if (run.waitsFor === null || run.number === null) {
    return `${run.runId} waits for something that this version of the factory can't continue. It started at ${run.startedAt}.`
  }
  return [
    `${run.runId} ${needOf(run.waitsFor)} It started at ${run.startedAt}.`,
    `  See it and reply:  pnpm factory chat ${String(run.number)}`,
  ].join('\n')
}

function needOf(waitsFor: NonNullable<WaitingRun['waitsFor']>): string {
  switch (waitsFor) {
    case 'plan':
      return 'needs your approval of the plan.'
    case 'responses':
      return 'needs your approval of the responses to the review.'
    case 'question':
      return 'needs your decision about what an agent raised.'
    case 'stopped':
      return 'waits because an agent stopped before its work was done.'
  }
}
