import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { addressOn, REHEARSAL_PORTS } from './rehearse-addresses'
import { openPage, openRehearsalBrowser, reloadPage, textOf } from './rehearse-browser'
import type { RehearsalRun } from './rehearse-context'
import { FactoryRun } from './rehearse-factory-run'
import {
  httpText,
  portIsListening,
  runWithDeadlinePnpm,
  sleep,
  waitFor,
} from './rehearse-processes'

const ADDRESS_LINE = /^The factory is up at http:\/\/127\.0\.0\.1:\d+\/\.$/u
const PORT_FREE_WAIT_MS = 1500
const DEV_SERVER_ANSWER_TIME_BUDGET_MS = 120_000
const MISSING_DIRECTORY_TIME_BUDGET_MS = 45_000

/**
 * The source file a row edits to prove a refresh reads the latest source, and the heading it replaces.
 * @riviere-role cli-option
 */
export const REFRESHED_HEADING = 'All Epics rehearsal refresh\n'

/**
 * A source edit that found nothing to replace, which means the page no longer holds the heading the
 * row edits and the row would prove nothing about a refresh.
 * @riviere-role cli-error
 */
export class SourceEditFoundNothing extends Error {
  constructor(pageFile: string) {
    super(`the source edit did not find the heading it replaces in ${pageFile}`)
    this.name = 'SourceEditFoundNothing'
  }
}

/**
 * A1 and A3: the live run builds once, announces one address, answers at it, and ends on Ctrl-C with
 * the port free again.
 * @riviere-role main
 */
export async function phaseLiveFlag(run: RehearsalRun): Promise<void> {
  run.log.say('\n=== A1: `pnpm --silent factory:full --live` ===')
  mkdirSync(run.paths.scratchDirectory, { recursive: true })
  rmSync(run.paths.mainArtifacts, { recursive: true, force: true })
  mkdirSync(run.paths.mainArtifacts, { recursive: true })
  const factory = new FactoryRun({
    name: 'live',
    port: REHEARSAL_PORTS.live,
    args: ['--live', '--release', '--port', String(REHEARSAL_PORTS.live)],
    copyDirectory: run.paths.copyDirectory,
    runDirectory: run.paths.runDirectory,
  })
  await factory.start()
  try {
    const address = await factory.waitUntilUp()
    await factory.answers('/api/runtime')
    const addressLines = factory
      .announced()
      .split('\n')
      .filter((line) => ADDRESS_LINE.test(line.trim()))
    const page = await httpText(`${factory.baseUrl()}/`)
    const pointsAtItsOwnPort = address.includes(`:${String(REHEARSAL_PORTS.live)}/`)
    if (addressLines.length === 1 && pointsAtItsOwnPort && page.status === 200) {
      run.rows.pass(
        'A1',
        `${address} — exactly one address line on the run's own output, and the page at it answered HTTP 200 (run on ${REHEARSAL_PORTS.live} with --release, because the dev server's fixed port 5179 is held by the director's run)`,
      )
    } else {
      run.rows.fail(
        'A1',
        `${String(addressLines.length)} address lines, pointing at its own port: ${String(pointsAtItsOwnPort)}, page HTTP ${String(page.status)}`,
      )
    }
    run.log.say(`address line: ${address}`)
    run.log.say(`page: HTTP ${String(page.status)}`)
  } finally {
    const exit = await factory.interrupt()
    run.log.say(`stopped with SIGINT: exit ${JSON.stringify(exit)}`)
    await sleep(PORT_FREE_WAIT_MS)
    if (portIsListening(REHEARSAL_PORTS.live)) {
      run.rows.fail(
        'A3',
        `the run left port ${String(REHEARSAL_PORTS.live)} listening after Ctrl-C`,
      )
    } else {
      run.log.say(`port ${String(REHEARSAL_PORTS.live)} free after SIGINT`)
    }
  }
}

/**
 * A8: a run handed a planning directory that is not there refuses with one sentence instead of
 * starting, building and serving an empty board.
 * @riviere-role main
 */
export async function phaseMissingDirectory(run: RehearsalRun): Promise<void> {
  run.log.say('\n=== A8: a planning directory that is not there ===')
  const missing = path.join(run.paths.scratchDirectory, 'no-such-planning-directory')
  rmSync(missing, { recursive: true, force: true })
  const command = await runWithDeadlinePnpm(
    run.paths.runDirectory,
    [
      '--silent',
      'factory:full',
      '--agent=connected',
      '--data=real',
      '--issues=json',
      '--release',
      '--port',
      String(REHEARSAL_PORTS.missing),
      '--artifacts-dir',
      missing,
    ],
    { cwd: run.paths.copyDirectory, timeoutMs: MISSING_DIRECTORY_TIME_BUDGET_MS },
  )
  const lines = `${command.stdout}\n${command.stderr}`
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
  run.log.say(
    `exit ${String(command.status)}, ${String(lines.length)} line(s): ${lines.join(' | ')}`,
  )
  const oneSentence = lines.length === 1
  if (command.status !== 0 && command.status !== null && oneSentence) {
    run.rows.pass('A8', `exit ${String(command.status)} and one line: ${lines[0]}`)
    return
  }
  run.rows.fail(
    'A8',
    `exit ${String(command.status)} and ${String(lines.length)} line(s) instead of one sentence: ${lines.join(' | ')}`,
  )
}

/**
 * A2: a run that serves the sources itself answers at its own dev server, and a refresh after an edit
 * shows the edit with nothing restarted. The edited file is put back whether the row passed or not.
 * @riviere-role main
 */
export async function phaseSourceDelivery(run: RehearsalRun): Promise<void> {
  run.log.say('\n=== A2: a refresh shows the latest source ===')
  const scratch = path.join(run.paths.scratchDirectory, 'source-run')
  rmSync(scratch, { recursive: true, force: true })
  mkdirSync(scratch, { recursive: true })
  const factory = new FactoryRun({
    name: 'source',
    port: REHEARSAL_PORTS.sourceBff,
    args: [
      '--agent=connected',
      '--data=real',
      '--issues=github',
      '--port',
      String(REHEARSAL_PORTS.sourceBff),
      '--web-port',
      String(REHEARSAL_PORTS.source),
      '--artifacts-dir',
      scratch,
    ],
    copyDirectory: run.paths.copyDirectory,
    runDirectory: run.paths.runDirectory,
  })
  const boardFile = path.join(
    run.paths.factoryRoot,
    'apps/web/src/features/epics-board/epics-board-page.tsx',
  )
  const original = readFileSync(boardFile, 'utf8')
  await factory.start()
  const browser = await openRehearsalBrowser()
  try {
    const address = await factory.waitUntilUp()
    const pageAddress = `${addressOn('source')}/`
    await waitFor(
      async () => {
        try {
          const response = await fetch(pageAddress)
          return response.ok ? true : undefined
        } catch {
          return undefined
        }
      },
      DEV_SERVER_ANSWER_TIME_BUDGET_MS,
      "the run's own dev server to answer",
    )
    await openPage(browser.page, addressOn('source'), '/')
    const before = await textOf(browser.page)
    const edited = original.replace('All Epics\n', REFRESHED_HEADING)
    if (edited === original) {
      throw new SourceEditFoundNothing(boardFile)
    }
    writeFileSync(boardFile, edited)
    await sleep(1200)
    await reloadPage(browser.page, 2000)
    const after = await textOf(browser.page)
    const oneAddress =
      address.includes(pageAddress.trim()) &&
      !address.includes(`:${String(REHEARSAL_PORTS.sourceBff)}/`)
    if (
      oneAddress &&
      before.includes('All Epics') &&
      !before.includes(REFRESHED_HEADING.trim()) &&
      after.includes(REFRESHED_HEADING.trim())
    ) {
      run.rows.pass(
        'A2',
        `the run announced only ${pageAddress} and served the page there itself; editing the heading in epics-board-page.tsx and refreshing showed "${REFRESHED_HEADING.trim()}" with nothing restarted (run with --web-port ${String(REHEARSAL_PORTS.source)} because the fixed default 5179 is held by the director's run)`,
      )
    } else {
      run.rows.fail(
        'A2',
        `address: ${address}; page before: ${before.slice(0, 90)}…; after: ${after.slice(0, 90)}…`,
      )
    }
  } finally {
    writeFileSync(boardFile, original)
    await browser.browser.close()
    await factory.interrupt()
    await sleep(PORT_FREE_WAIT_MS)
    if (portIsListening(REHEARSAL_PORTS.source) || portIsListening(REHEARSAL_PORTS.sourceBff)) {
      run.log.say(
        `  the source run left ${String(REHEARSAL_PORTS.source)} or ${String(REHEARSAL_PORTS.sourceBff)} listening`,
      )
    }
  }
}
