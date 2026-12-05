import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import { rehearsalPathsIn, type RehearsalRun } from './rehearse-context'
import { epicPagePhase } from './rehearse-epic-page-phase'
import { phaseLiveFlag, phaseMissingDirectory, phaseSourceDelivery } from './rehearse-live-phases'
import { mainPhase } from './rehearse-main-run'
import {
  rehearsalOptionsIn,
  requireRecorderFirstOnPath,
  RehearsalRefused,
  type RehearsalPhaseName,
} from './rehearse-options'
import { runCommand } from './rehearse-processes'
import { exitCodeOf, reportFilesOf, tallyLineOf, tallyOf } from './rehearse-report'
import { piPhase, sandboxPhase } from './rehearse-sandbox-phases'
import { RehearsalLog, RehearsalRows } from './rehearse-tally'

const PHASES: Readonly<Record<RehearsalPhaseName, (run: RehearsalRun) => Promise<void>>> = {
  live: phaseLiveFlag,
  missing: phaseMissingDirectory,
  source: phaseSourceDelivery,
  main: mainPhase,
  sandbox: sandboxPhase,
  pi: piPhase,
  'epic-page': epicPagePhase,
}

/**
 * One rehearsal: the phases it was narrowed to, each driven against the checkout it was handed, then the
 * tally written and the exit code said. A phase that throws is written down and the next one runs, so
 * one broken phase cannot hide the rows of the others.
 * @riviere-role main
 */
async function main(): Promise<number> {
  const options = rehearsalOptionsIn(process.argv.slice(2))
  const ghPath = ghPathInPath(options.copyDirectory)
  requireRecorderFirstOnPath(ghPath, options.recorderDirectory)
  const paths = rehearsalPathsIn(options.copyDirectory, options.reportDirectory)
  mkdirSync(paths.runDirectory, { recursive: true })
  mkdirSync(paths.scratchDirectory, { recursive: true })
  const run: RehearsalRun = {
    options,
    paths,
    rows: new RehearsalRows(),
    log: new RehearsalLog(),
  }
  run.log.say(`rehearsal starting at ${new Date().toISOString()}`)
  run.log.say(`copy: ${options.copyDirectory}`)
  run.log.say(`recorder first on PATH: ${ghPath}`)
  for (const name of options.phaseNames) {
    try {
      await PHASES[name](run)
    } catch (error) {
      run.log.say(
        `\nphase ${name} threw: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`,
      )
    }
  }
  writeFileSync(path.join(paths.runDirectory, 'rehearsal.log'), run.log.written())
  const tally = tallyOf(run.rows.recorded())
  const report = reportFilesOf(tally, options.copyDirectory, new Date())
  writeFileSync(path.join(options.reportDirectory, 'coverage.md'), report.markdown)
  writeFileSync(path.join(options.reportDirectory, 'coverage.json'), report.json)
  run.log.say(`\n${tallyLineOf(tally)}`)
  for (const failure of tally.failures) {
    run.log.say(`FAIL ${failure.id} — ${failure.evidence}`)
  }
  const exitCode = exitCodeOf(tally)
  run.log.say(exitCode === 0 ? 'rehearsal passed every row' : 'rehearsal failed at least one row')
  return exitCode
}

function ghPathInPath(copyDirectory: string): string {
  return runCommand('sh', ['-c', 'command -v gh'], { cwd: copyDirectory }).stdout.trim()
}

function isMainModule(): boolean {
  const entrypoint = process.argv[1]
  return (
    entrypoint !== undefined && import.meta.url === pathToFileURL(path.resolve(entrypoint)).href
  )
}

if (isMainModule()) {
  main().then(
    (exitCode) => {
      process.exit(exitCode)
    },
    (error: unknown) => {
      if (error instanceof RehearsalRefused) {
        process.stderr.write(`${error.message}\n`)
        process.exit(2)
        return
      }
      process.stderr.write(
        `${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
      )
      process.exit(1)
    },
  )
}
