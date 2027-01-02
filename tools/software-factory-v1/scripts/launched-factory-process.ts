import type { ChildProcess } from 'node:child_process'

const SIGNAL_REFUSALS_AFTER_THE_END: readonly string[] = ['ESRCH', 'EPERM']

/** @riviere-role main */
export interface LaunchedFactoryProcess {
  readonly stop: () => void
  readonly whenStopped: (listener: (exitCode: number) => void) => void
}

/**
 * The handle the run stops a started process with, and the code it reports when that process stops.
 * Ctrl-C stops the run, stops the processes the run started and frees the port, and pnpm prints its
 * own lifecycle line and exit code because pnpm is the process the terminal interrupted. A child
 * killed by a signal reaches this process with no code of its own, and it is reported as the failure
 * it is, because a crash must not read as a stop that was asked for. A child that starts processes
 * of its own, Vite and the esbuild it runs, is spawned as the leader of its own group, so stopping
 * it is one signal to the group and nothing it started outlives the run.
 * @riviere-role main
 */
export function launchedProcessOf(
  child: ChildProcess,
  startsChildProcesses: boolean,
): LaunchedFactoryProcess {
  return {
    stop: () => {
      if (hasAlreadyStopped(child)) {
        return
      }
      const pid = child.pid
      if (pid !== undefined) {
        stopUnlessEnded(startsChildProcesses ? -pid : pid)
      }
    },
    whenStopped: (listener) => {
      child.on('exit', (exitCode) => listener(exitCode ?? 1))
    },
  }
}

/**
 * Whether a process the run started has already ended. Ctrl-C stops everything the run started, and
 * the stop of the BFF ends the run through the same handler, so one process is stopped twice: the
 * second stop must do nothing rather than signal a pid the system has already given away.
 */
function hasAlreadyStopped(child: ChildProcess): boolean {
  return child.exitCode !== null || child.signalCode !== null
}

/**
 * A process can end just before the stop, when the run hasn't heard about it yet. The system then
 * refuses the signal: Linux doesn't find the process, and macOS doesn't permit a signal to a group
 * whose leader has ended. Both mean that there is nothing left to stop.
 */
function stopUnlessEnded(target: number): void {
  try {
    process.kill(target, 'SIGTERM')
  } catch (error) {
    if (!isRefusedAfterTheEnd(error)) {
      throw error
    }
  }
}

function isRefusedAfterTheEnd(error: unknown): boolean {
  return (
    error instanceof Error &&
    'code' in error &&
    SIGNAL_REFUSALS_AFTER_THE_END.some((code) => code === error.code)
  )
}
