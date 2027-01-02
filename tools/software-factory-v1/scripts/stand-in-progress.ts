import { setTimeout as pause } from 'node:timers/promises'
import type { RecordedStep } from './run-recording'
import type { StandInWait } from './stand-in-conversations'
import { endedStep, openStep, saveRun, type StandInRun } from './stand-in-factory-runs'
import type { StandInFactoryOptions } from './stand-in-review'

/** @riviere-role main */
export type ExitCode = 0 | 3

/** @riviere-role main */
export function finish(options: StandInFactoryOptions, run: StandInRun): ExitCode {
  const last = run.workflow === 'start-implementation' ? [endedStep('mark-ready-for-human')] : []
  saveRun(options.databasePath, { ...run, steps: [...run.steps, ...last] }, 'success')
  options.print(`The run ${run.runId} has finished.`)
  return 0
}

/**
 * Records what the run waits for, then stops.
 * @riviere-role main
 */
export function waitForPerson(
  options: StandInFactoryOptions,
  run: StandInRun,
  waiting: RecordedStep,
  wait: StandInWait,
): ExitCode {
  const { name, startedAt } = waiting
  saveRun(
    options.databasePath,
    {
      ...run,
      steps: [...run.steps, { name, startedAt, endedAt: null, suspendPayload: { ...wait } }],
    },
    'suspended',
  )
  options.print(`The run ${run.runId} waits for you.`)
  return 3
}

/**
 * Records the step when it starts and again when it ends.
 * @riviere-role main
 */
export async function work(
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
