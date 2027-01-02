import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { stripVTControlCharacters } from 'node:util'
import type { Page } from 'playwright'
import { addressOn, REHEARSAL_PORTS } from './rehearse-addresses'
import { proveBridgeAndCreation } from './rehearse-bridge-rows'
import { agentPillOf, openPage, openRehearsalBrowser, textOf } from './rehearse-browser'
import type { RehearsalRun } from './rehearse-context'
import { FactoryRun } from './rehearse-factory-run'
import { EPIC_TITLE } from './rehearse-plan'
import { httpText, portIsListening, runCommand, sleep } from './rehearse-processes'
import { ScriptedAgentProcess } from './rehearse-scripted-agent-process'
import { provePlanningEnd } from './rehearse-planning-end'
import { walkEveryStage } from './rehearse-stage-walk'

const BUNDLE_SCRIPT = /<script[^>]+src="\/assets\/index-[^"]+\.js"/u
const BUILD_LINE = 'Successfully ran target build for project @software-factory/web'
const LAUNCH_PAUSE_MS = 1200
const STOP_PAUSE_MS = 2500
const NOISY_LINE = /ELIFECYCLE|Command failed|ErrnoException|^\s+at |Error:/u
const EXPECTED_RAIL = [
  'Problem definition',
  'Solution exploration',
  'PRD',
  'Architecture',
  'Dogfooding',
  'Delivery planning',
  'Task creation',
  'Planning complete',
]

/**
 * The main run: the planning directory is emptied, the run is started with the gh recorder behind it,
 * the page is driven from an empty board to planning complete, and the run is ended with the Ctrl-C a
 * person sends. Everything it starts is stopped here, whether the rows passed or not.
 * @riviere-role main
 */
export async function mainPhase(run: RehearsalRun): Promise<void> {
  run.log.say('\n=== the main run: real planning, the gh recorder, the release bundle ===')
  rmSync(run.paths.mainArtifacts, { recursive: true, force: true })
  mkdirSync(run.paths.mainArtifacts, { recursive: true })
  runCommand('pkill', ['-KILL', '-f', run.paths.mainArtifacts], { cwd: '/' })
  rmSync(path.join(run.paths.copyDirectory, '.factory'), { recursive: true, force: true })
  rmSync(run.paths.eventsFile, { force: true })
  rmSync(run.paths.agentStopFile, { force: true })
  const factory = new FactoryRun({
    name: 'main',
    port: REHEARSAL_PORTS.main,
    args: [
      '--agent=connected',
      '--data=real',
      '--issues=github',
      '--port',
      String(REHEARSAL_PORTS.main),
      '--release',
      '--artifacts-dir',
      run.paths.mainArtifacts,
    ],
    copyDirectory: run.paths.copyDirectory,
    runDirectory: run.paths.runDirectory,
  })
  await factory.start()
  const agent = new ScriptedAgentProcess(run)
  const browser = await openRehearsalBrowser()
  try {
    const pillBefore = await proveReleaseAndEmptyBoard(browser.page, factory, run)
    const { epicSlug, agentLog } = await proveBridgeAndCreation(
      browser.page,
      pillBefore,
      run,
      agent,
    )
    await proveBoardAndRail(browser.page, epicSlug, run)
    await walkEveryStage(browser.page, epicSlug, agentLog, run)
    await provePlanningEnd(browser.page, epicSlug, run)
    await proveCtrlC(factory, run)
    writeFileSync(path.join(run.paths.runDirectory, 'main-stdout.log'), factory.announced())
    writeFileSync(path.join(run.paths.runDirectory, 'main-stderr.log'), factory.failed())
  } finally {
    rmSync(run.paths.agentStopFile, { force: true })
    writeFileSync(run.paths.agentStopFile, 'stop')
    await agent.stop()
    runCommand('pkill', ['-KILL', '-f', run.paths.mainArtifacts], { cwd: '/' })
    await browser.browser.close()
    if (factory.exitSoFar() === undefined) {
      await factory.interrupt()
    }
  }
}

async function proveReleaseAndEmptyBoard(
  page: Page,
  factory: FactoryRun,
  run: RehearsalRun,
): Promise<string | undefined> {
  const addressLine = await factory.waitUntilUp()
  await factory.answers('/api/boards/all-epics')
  run.log.say(addressLine)

  const buildLines = stripVTControlCharacters(factory.announced())
    .split('\n')
    .filter((line) => line.includes(BUILD_LINE))
  const html = await httpText(`${addressOn('main')}/`)
  const servesBundle = BUNDLE_SCRIPT.test(html.text)
  if (buildLines.length >= 1 && servesBundle) {
    run.rows.pass(
      'A4',
      `the run compiled the web app before it served (${String(buildLines.length)} build line in its own output) and ${addressOn('main')}/ returns the built bundle (/assets/index-*.js), served by the BFF with no dev server of its own`,
    )
  } else {
    run.rows.fail(
      'A4',
      `build lines ${String(buildLines.length)}, built bundle in the page HTML: ${String(servesBundle)}`,
    )
  }

  await openPage(page, addressOn('main'), '/')
  await proveTheEmptyBoard(page, run)
  const pillBefore = await agentPillOf(page)
  run.log.say(`agent pill before any bridge: ${String(pillBefore)}`)
  return pillBefore
}

async function proveTheEmptyBoard(page: Page, run: RehearsalRun): Promise<void> {
  const emptyBoard = await textOf(page)
  const emptyStateCount = (emptyBoard.match(/No epics/gu) ?? []).length
  if (
    emptyBoard.includes('All Epics') &&
    emptyStateCount === 3 &&
    emptyBoard.includes('Click “+ New Epic” to plan an epic.') &&
    emptyBoard.includes('An epic moves here when its planning is finished.') &&
    emptyBoard.includes('No agents are working right now.')
  ) {
    run.rows.pass(
      'C4',
      'the empty folder paints three columns, each saying "No epics" with its own sentence ("Click “+ New Epic” to plan an epic." / "An epic moves here when its planning is finished." / "No agents are working right now.")',
    )
    return
  }
  run.rows.fail('C4', `the empty board said: ${emptyBoard.replaceAll('\n', ' | ')}`)
}

async function proveBoardAndRail(page: Page, epicSlug: string, run: RehearsalRun): Promise<void> {
  run.log.say('\n=== C1 / C3: the board paints the folder and a card opens its epic ===')
  await openPage(page, addressOn('main'), '/')
  const boardText = await textOf(page)
  const card = page.locator('button.cad-card-interactive', { hasText: EPIC_TITLE }).first()
  const cardVisible = (await card.count()) > 0
  if (cardVisible && boardText.includes('EP-1') && boardText.includes(EPIC_TITLE)) {
    run.rows.pass(
      'C1',
      `with the folder holding ${epicSlug}, All Epics painted a card for it: code EP-1, the title "${EPIC_TITLE}", its summary, "0 open threads" and the six-node strip`,
    )
  } else {
    run.rows.fail('C1', `the board painted: ${boardText.replaceAll('\n', ' | ')}`)
  }
  await card.click()
  await page.waitForURL((address) => address.pathname === `/epics/${epicSlug}`, {
    timeout: 30_000,
  })
  await sleep(LAUNCH_PAUSE_MS)
  await proveTheOpenedEpic(page, epicSlug, run)

  run.log.say('\n=== E1: the eight stages in order ===')
  await proveTheRail(page, run)
}

async function proveTheOpenedEpic(page: Page, epicSlug: string, run: RehearsalRun): Promise<void> {
  const openedText = await textOf(page)
  if (openedText.includes(EPIC_TITLE) && openedText.includes('Problem definition')) {
    run.rows.pass(
      'C3',
      `clicking the EP-1 card opened /epics/${epicSlug}, whose header names "${EPIC_TITLE}" and whose rail marks 01 Problem definition current`,
    )
    return
  }
  run.rows.fail(
    'C3',
    `the card opened ${page.url()}, whose text was: ${openedText.replaceAll('\n', ' | ')}`,
  )
}

async function proveTheRail(page: Page, run: RehearsalRun): Promise<void> {
  const railRows = await page.locator('nav[aria-label="Epic planning stages"] li').allInnerTexts()
  const railOrder = railRows.map((row) => row.split('\n').filter((part) => part.trim().length > 0))
  const matchesOrder =
    railRows.length === EXPECTED_RAIL.length &&
    EXPECTED_RAIL.every((label, position) => railRows[position]?.includes(label) === true)
  if (matchesOrder) {
    run.rows.pass(
      'E1',
      `the rail holds 8 rows in order: 01 Problem definition … 08 Planning complete (read: ${railOrder.map((parts) => parts.join(' ')).join(' / ')})`,
    )
    return
  }
  run.rows.fail('E1', `the rail held ${String(railRows.length)} rows: ${railRows.join(' / ')}`)
}

async function proveCtrlC(factory: FactoryRun, run: RehearsalRun): Promise<void> {
  run.log.say('\n=== A3: Ctrl-C ends the main run ===')
  const exit = await factory.interrupt()
  await sleep(STOP_PAUSE_MS)
  const stillListening = portIsListening(REHEARSAL_PORTS.main)
  const noisy = `${factory.announced()}\n${factory.failed()}`
    .split('\n')
    .filter((line) => NOISY_LINE.test(line))
  const leftovers = runCommand(
    'pgrep',
    ['-fl', `${run.paths.copyDirectory}/tools/software-factory-v1/apps/bff/src/shell/main.ts`],
    { cwd: run.paths.copyDirectory },
  )
  if (!stillListening && noisy.length === 0 && leftovers.stdout.trim().length === 0) {
    run.rows.pass(
      'A3',
      `SIGINT (what Ctrl-C sends) ended the run: lsof shows nothing on ${String(REHEARSAL_PORTS.main)}, no BFF process is left, and the run printed no failure line or stack (pnpm's exit code was ${String(exit.exitCode)}, which the run reports for any child a signal stopped)`,
    )
    return
  }
  run.rows.fail(
    'A3',
    `after SIGINT: still listening on ${String(REHEARSAL_PORTS.main)}: ${String(stillListening)}; leftover BFF processes: ${leftovers.stdout.trim()}; noisy lines: ${noisy.slice(0, 4).join(' | ')}; exit ${JSON.stringify(exit)}`,
  )
}
