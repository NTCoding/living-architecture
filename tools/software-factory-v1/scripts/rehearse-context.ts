import path from 'node:path'
import type { RehearsalOptions } from './rehearse-options'
import type { RehearsalLog, RehearsalRows } from './rehearse-tally'

/**
 * Where one rehearsal writes: the checkout it drives, the scratch directory inside that checkout, the
 * planning directory the main run reads, and the report directory's run folder.
 * @riviere-role cli-option
 */
export interface RehearsalPaths {
  readonly copyDirectory: string
  readonly factoryRoot: string
  readonly scratchDirectory: string
  readonly mainArtifacts: string
  readonly runDirectory: string
  readonly eventsFile: string
  readonly agentStopFile: string
  readonly agentPauseFile: string
}

/**
 * Everything a phase needs and nothing it does not: what the command was told, where it writes, the
 * rows it records and the log it says.
 * @riviere-role main
 */
export interface RehearsalRun {
  readonly options: RehearsalOptions
  readonly paths: RehearsalPaths
  readonly rows: RehearsalRows
  readonly log: RehearsalLog
}

/**
 * The directories one rehearsal writes into, all of them inside the checkout it drives and the report
 * directory it was given, so nothing it does reaches the checkout a person is using.
 * @riviere-role cli-option
 */
export function rehearsalPathsIn(copyDirectory: string, reportDirectory: string): RehearsalPaths {
  const scratchDirectory = path.join(copyDirectory, '.local', 'rehearsal')
  const runDirectory = path.join(reportDirectory, 'run')
  return {
    copyDirectory,
    factoryRoot: path.join(copyDirectory, 'tools/software-factory-v1'),
    scratchDirectory,
    mainArtifacts: path.join(scratchDirectory, 'PRDs'),
    runDirectory,
    eventsFile: path.join(runDirectory, 'agent-events.jsonl'),
    agentStopFile: path.join(runDirectory, 'agent-stop'),
    agentPauseFile: path.join(runDirectory, 'agent-pause'),
  }
}
