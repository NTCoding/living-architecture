import path from 'node:path'
import process from 'node:process'

const COPY_FLAG = '--copy'
const RECORDER_FLAG = '--recorder'
const REPORT_DIRECTORY_FLAG = '--report-dir'
const ONLY_PREFIX = '--only='
const COPY_VARIABLE = 'REHEARSAL_COPY'
const RECORDER_VARIABLE = 'REHEARSAL_RECORDER'
const REPORT_DIRECTORY_VARIABLE = 'REHEARSAL_REPORT_DIR'

/**
 * Every phase of the rehearsal, in the order one command runs them. A phase can be named on its own
 * with `--only=`, which is how a single row is driven again without paying for the whole rehearsal.
 * @riviere-role cli-option
 */
export const REHEARSAL_PHASE_NAMES = [
  'live',
  'missing',
  'source',
  'main',
  'sandbox',
  'pi',
  'epic-page',
] as const

/** @riviere-role cli-option */
export type RehearsalPhaseName = (typeof REHEARSAL_PHASE_NAMES)[number]

/**
 * What the one command was told: the checkout it drives, the directory holding the stand-in `gh`, the
 * directory the tally goes into, and the phases it was narrowed to.
 * @riviere-role cli-option
 */
export interface RehearsalOptions {
  readonly copyDirectory: string
  readonly recorderDirectory: string
  readonly reportDirectory: string
  readonly phaseNames: readonly RehearsalPhaseName[]
}

/**
 * A refusal that keeps the rehearsal from starting at all. It is one sentence, it goes to stderr, and
 * its exit code is the one a shell reports for a command that could not be run.
 * @riviere-role cli-error
 */
export class RehearsalRefused extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'RehearsalRefused'
  }
}

/**
 * The refusal a run that was handed no checkout or no recorder gets: neither can be guessed, and a
 * rehearsal against the wrong checkout proves nothing about the right one.
 * @riviere-role cli-error
 */
export class MissingRehearsalOptions extends RehearsalRefused {
  constructor() {
    super(
      `the rehearsal needs ${COPY_FLAG} <a checkout of this repo> and ${RECORDER_FLAG} <the directory that holds the stand-in gh>.`,
    )
    this.name = 'MissingRehearsalOptions'
  }
}

/**
 * The refusal a run whose `gh` is not the recorder gets: this rehearsal never calls the real GitHub,
 * so a `gh` resolved from anywhere else is a rehearsal that would write to a real repository.
 * @riviere-role cli-error
 */
export class RecorderNotFirstOnPath extends RehearsalRefused {
  constructor(message: string) {
    super(message)
    this.name = 'RecorderNotFirstOnPath'
  }
}

/**
 * The refusal a run narrowed to a phase the rehearsal does not have: the names are a closed set, and
 * a mistyped one would otherwise drive nothing and report a clean tally.
 * @riviere-role cli-error
 */
export class UnknownRehearsalPhase extends RehearsalRefused {
  constructor(name: string) {
    super(`no phase named ${name}`)
    this.name = 'UnknownRehearsalPhase'
  }
}

/**
 * The options of one run, read from the flags a person typed and the variables that stand in for them
 * where a harness calls the command. A flag wins over its variable, and the report directory is the
 * working directory when neither names one.
 * @riviere-role cli-option
 */
export function rehearsalOptionsIn(
  argv: readonly string[],
  environment: Readonly<Record<string, string | undefined>> = process.env,
  workingDirectory: string = process.cwd(),
): RehearsalOptions {
  const copyDirectory = flagValueIn(argv, COPY_FLAG) ?? environment[COPY_VARIABLE]
  const recorderDirectory = flagValueIn(argv, RECORDER_FLAG) ?? environment[RECORDER_VARIABLE]
  if (copyDirectory === undefined || recorderDirectory === undefined) {
    throw new MissingRehearsalOptions()
  }
  return {
    copyDirectory,
    recorderDirectory,
    reportDirectory:
      flagValueIn(argv, REPORT_DIRECTORY_FLAG) ??
      environment[REPORT_DIRECTORY_VARIABLE] ??
      workingDirectory,
    phaseNames: phaseNamesIn(
      argv.find((argument) => argument.startsWith(ONLY_PREFIX))?.slice(ONLY_PREFIX.length),
    ),
  }
}

/**
 * Refuses the run unless the `gh` on the path is the recorder's, naming what `gh` resolved to. The
 * recorder records the calls instead of making them, so it has to win the lookup by being first.
 * @riviere-role main
 */
export function requireRecorderFirstOnPath(ghPathInPath: string, recorderDirectory: string): void {
  const refusal = recorderRefusalFor(ghPathInPath, recorderDirectory)
  if (refusal !== undefined) {
    throw new RecorderNotFirstOnPath(refusal)
  }
}

/**
 * The sentence a run gets when the `gh` on the path is not the recorder's, and nothing when it is.
 * @riviere-role main
 */
export function recorderRefusalFor(
  ghPathInPath: string,
  recorderDirectory: string,
): string | undefined {
  const resolved = ghPathInPath === '' ? 'nothing' : ghPathInPath
  if (ghPathInPath !== '' && path.dirname(ghPathInPath) === path.resolve(recorderDirectory)) {
    return undefined
  }
  return `put the recorder first on PATH and pass ${RECORDER_FLAG} <its directory>: gh resolves to ${resolved}, and this rehearsal never calls the real GitHub.`
}

function flagValueIn(argv: readonly string[], flag: string): string | undefined {
  const flagIndex = argv.indexOf(flag)
  return flagIndex === -1 ? undefined : argv[flagIndex + 1]
}

function phaseNamesIn(narrowed: string | undefined): readonly RehearsalPhaseName[] {
  if (narrowed === undefined) {
    return REHEARSAL_PHASE_NAMES
  }
  return narrowed.split(',').map((name) => phaseNameOf(name.trim()))
}

function phaseNameOf(name: string): RehearsalPhaseName {
  const phaseName = REHEARSAL_PHASE_NAMES.find((candidate) => candidate === name)
  if (phaseName === undefined) {
    throw new UnknownRehearsalPhase(name)
  }
  return phaseName
}
