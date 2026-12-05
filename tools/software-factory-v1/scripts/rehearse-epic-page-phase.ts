import type { Page, Request, Route } from 'playwright'
import { DEMO_EPIC_SLUG } from './demo-comment-threads'
import { addressOn, REHEARSAL_PORTS } from './rehearse-addresses'
import { openPage, openRehearsalBrowser, textOf } from './rehearse-browser'
import type { RehearsalRun } from './rehearse-context'
import { RehearsalDevServer } from './rehearse-dev-server'
import { FactoryRun } from './rehearse-factory-run'
import { httpText, portIsListening, runPnpm, sleep, waitFor } from './rehearse-processes'
import { epicWorkspaceAt } from './rehearse-workspace'

const EPIC_PATH = `/epics/${DEMO_EPIC_SLUG}`
const WORKSPACE_PATH = `/api/epics/${DEMO_EPIC_SLUG}`
const PATH_THE_HOST_DOES_NOT_SERVE = `${WORKSPACE_PATH}/workspace-v2`
const API_ROUTES = '**/api/**'
const APP_PAGE_ROOT = '<div id="root">'
const LOADING_WORDS = 'LOADING EPIC WORKSPACE…'
const FAILURE_WORDS = 'The factory did not answer the epic workspace after 4 tries'
const STALE_WORDS = 'This page is out of date. Reload the page to reach the factory.'
const MISSING_WORDS = 'Epic not found'
const RETRY = 'Retry'
const LEAST_ATTEMPTS = 2
const PORT_FREE_WAIT_MS = 2000
const SETTLE_MS = 900
const TEARDOWN_WAIT_MS = 1500
const DRAW_TIME_BUDGET_MS = 40_000
const LOADING_TIME_BUDGET_MS = 20_000
const FAILURE_TIME_BUDGET_MS = 40_000
const STALE_TIME_BUDGET_MS = 40_000

/**
 * I1 and I2: the epic page when the factory's answer is not the one the page expects. The BFF is a run
 * of the factory reading the seeded sandbox, and the page is served by the app's own dev server, which
 * the rehearsal holds so it keeps serving while the BFF is stopped. Everything it starts is stopped
 * here, whether the rows passed or not.
 * @riviere-role main
 */
export async function epicPagePhase(run: RehearsalRun): Promise<void> {
  run.log.say('\n=== I1 / I2: the epic page when the factory cannot answer ===')
  const busyPort = portsInUse()
  if (busyPort !== undefined) {
    run.rows.fail('I1', `port ${String(busyPort)} was already listening, so no row was driven`)
    run.rows.fail('I2', `port ${String(busyPort)} was already listening, so no row was driven`)
    return
  }
  const factory = sandboxFactoryRun(run)
  await factory.start()
  const browser = await openRehearsalBrowser()
  const devServer = new RehearsalDevServer(run, REHEARSAL_PORTS.epicPage, addressOn('epicPageBff'))
  try {
    const bffAddress = await factory.waitUntilUp()
    await factory.answers(WORKSPACE_PATH)
    run.log.say(bffAddress)
    await devServer.start()
    run.log.say(
      `the app's own dev server is up at ${devServer.address()}, proxying /api to ${factory.baseUrl()}`,
    )
    await proveStaleTab(browser.page, run, devServer, factory.baseUrl())
    await proveBusyFactory(browser.page, run, devServer, factory)
  } catch (error) {
    const sentence = error instanceof Error ? error.message : String(error)
    if (!run.rows.has('I1')) {
      run.rows.fail('I1', `the phase threw before the row was driven: ${sentence}`)
    }
    if (!run.rows.has('I2')) {
      run.rows.fail('I2', `the phase threw before the row was driven: ${sentence}`)
    }
  } finally {
    await browser.browser.close()
    await devServer.stop()
    if (factory.exitSoFar() === undefined) {
      await factory.interrupt()
    }
    await sleep(TEARDOWN_WAIT_MS)
    const teardown = runPnpm(['--silent', 'factory:sandbox:teardown'], {
      cwd: run.paths.copyDirectory,
    })
    run.log.say(`teardown: exit ${String(teardown.status)} ${teardown.stdout.trim()}`)
    run.log.say(
      `ports after the phase: ${String(REHEARSAL_PORTS.epicPage)} listening ${String(portIsListening(REHEARSAL_PORTS.epicPage))}, ${String(REHEARSAL_PORTS.epicPageBff)} listening ${String(portIsListening(REHEARSAL_PORTS.epicPageBff))}`,
    )
  }
}

/**
 * I2: an API path answered with the app's own page is a tab whose bundle is older than the server, and
 * such a tab reloads itself once instead of drawing the epic as missing. The answer is the host's own:
 * its reply to a path it does not serve, replayed for the path the tab asks, which is exactly what a
 * stale bundle meets.
 * @riviere-role main
 */
async function proveStaleTab(
  page: Page,
  run: RehearsalRun,
  devServer: RehearsalDevServer,
  bffAddress: string,
): Promise<void> {
  run.log.say("\n=== I2: an API path that answers with the app's own page ===")
  try {
    const hostsOwnPage = await httpText(`${bffAddress}${PATH_THE_HOST_DOES_NOT_SERVE}`)
    const answersWithItsPage =
      hostsOwnPage.status === 200 && hostsOwnPage.text.includes(APP_PAGE_ROOT)
    run.log.say(
      `  ${PATH_THE_HOST_DOES_NOT_SERVE} answered HTTP ${String(hostsOwnPage.status)} with ${String(hostsOwnPage.text.length)} characters of the app's own page: ${String(answersWithItsPage)}`,
    )
    const loads: string[] = []
    const answers: string[] = []
    const countingLoads = (): void => {
      loads.push(page.url())
    }
    const answeringWithThePage = async (route: Route): Promise<void> => {
      answers.push(route.request().url())
      await route.fulfill({
        status: hostsOwnPage.status,
        contentType: 'text/html',
        body: hostsOwnPage.text,
      })
    }
    page.on('load', countingLoads)
    await page.route(`**${WORKSPACE_PATH}`, answeringWithThePage)
    try {
      await openTabThatMayReload(page, devServer.address(), EPIC_PATH)
      const whileItRead = await pageWordsUntil(
        page,
        STALE_WORDS,
        STALE_TIME_BUDGET_MS,
        'the tab to say the page is out of date',
      )
      const reloadsItTook = loads.length - 1
      await page.getByRole('button', { name: RETRY }).click()
      await sleep(SETTLE_MS)
      const afterRetry = await pageWords(page)
      const readings = [...whileItRead, afterRetry]
      const reloadsAfterRetry = loads.length - 1
      const neverMissing = readings.every((reading) => !reading.includes(MISSING_WORDS))
      if (answersWithItsPage && reloadsItTook === 1 && reloadsAfterRetry === 1 && neverMissing) {
        run.rows.pass(
          'I2',
          `${PATH_THE_HOST_DOES_NOT_SERVE} — a path the host does not serve — answered HTTP 200 with the app's own page (${APP_PAGE_ROOT}), and answering the tab's own GET ${WORKSPACE_PATH} with that same answer made the tab load once and reload itself exactly once (${String(loads.length)} document loads) rather than draw "${MISSING_WORDS}", which none of the ${String(readings.length)} page readings said; ${String(answers.length)} such answers in the same tab, the one after the reload and the ones Retry drew, left it at ${String(loads.length)} loads with the page saying "${STALE_WORDS}"`,
        )
        return
      }
      run.rows.fail(
        'I2',
        `the host's own answer held the app page: ${String(answersWithItsPage)}; document loads after the first: ${String(reloadsItTook)} then ${String(reloadsAfterRetry)} (${loads
          .map((address) => new URL(address).pathname)
          .join(
            ', ',
          )}); "${MISSING_WORDS}" was never read: ${String(neverMissing)}; the ${String(answers.length)} answers drawn from ${String(readings.length)} readings read: ${afterRetry.slice(0, 300)}`,
      )
    } finally {
      page.off('load', countingLoads)
      await page.unroute(`**${WORKSPACE_PATH}`, answeringWithThePage)
    }
  } catch (error) {
    run.rows.fail(
      'I2',
      `${error instanceof Error ? error.message : String(error)}; the page read: ${await pageWords(page)}`,
    )
  }
}

/**
 * I1: an epic page whose factory cannot answer is not an epic that is missing. The BFF is stopped and
 * the page reloaded, so every read it makes fails while the dev server keeps serving it: the page waits
 * with `LOADING EPIC WORKSPACE…`, then names what failed and offers Retry, and Retry draws the
 * workspace once the factory answers again.
 * @riviere-role main
 */
async function proveBusyFactory(
  page: Page,
  run: RehearsalRun,
  devServer: RehearsalDevServer,
  factory: FactoryRun,
): Promise<void> {
  run.log.say('\n=== I1: a factory that is not answering, and an epic that is there ===')
  try {
    const drawn = await epicWorkspaceAt(devServer.address(), DEMO_EPIC_SLUG)
    await openPage(page, devServer.address(), EPIC_PATH)
    await pageWordsUntil(
      page,
      drawn.epic.title,
      DRAW_TIME_BUDGET_MS,
      `the workspace for ${DEMO_EPIC_SLUG} to draw`,
    )
    run.log.say(`  the page drew "${drawn.epic.title}" from ${devServer.address()}`)

    const stopped = await factory.interrupt()
    await sleep(PORT_FREE_WAIT_MS)
    const bffStopped = !portIsListening(REHEARSAL_PORTS.epicPageBff)
    const pageStillServed = (await httpText(`${devServer.address()}/`)).status === 200
    run.log.say(
      `  the BFF stopped (${JSON.stringify(stopped)}): port ${String(REHEARSAL_PORTS.epicPageBff)} free ${String(bffStopped)}; the dev server at ${devServer.address()} still served the page: ${String(pageStillServed)}`,
    )

    const readings = await readingsWhileTheFactoryIsGone(page)
    if (
      !(
        bffStopped &&
        pageStillServed &&
        readings.neverMissing &&
        readings.attempts >= LEAST_ATTEMPTS &&
        readings.retryControls === 1
      )
    ) {
      run.rows.fail(
        'I1',
        `with the BFF stopped: the port was free ${String(bffStopped)}, the dev server still served the page ${String(pageStillServed)}, the page asked GET ${WORKSPACE_PATH} ${String(readings.attempts)} time(s), the Retry control was drawn ${String(readings.retryControls)} time(s), and "${MISSING_WORDS}" was never read ${String(readings.neverMissing)}; the page read: ${readings.readings.at(-1)?.slice(0, 300)}`,
      )
      return
    }

    const answering = sandboxFactoryRun(run)
    run.log.say(`  starting the BFF again on ${String(REHEARSAL_PORTS.epicPageBff)}`)
    await answering.start()
    try {
      await answering.waitUntilUp()
      await answering.answers(WORKSPACE_PATH)
      await page.getByRole('button', { name: RETRY }).click()
      const drawnAgain = await epicWorkspaceAt(devServer.address(), DEMO_EPIC_SLUG)
      await pageWordsUntil(
        page,
        drawnAgain.epic.title,
        DRAW_TIME_BUDGET_MS,
        `the workspace for ${DEMO_EPIC_SLUG} to draw after Retry`,
      )
      run.rows.pass(
        'I1',
        `the page drew "${drawn.epic.title}" from ${devServer.address()}; SIGINT ended the BFF's run and freed ${String(REHEARSAL_PORTS.epicPageBff)} while the dev server kept serving the page there, and a reload then showed "${LOADING_WORDS}" while the page asked GET ${WORKSPACE_PATH} ${String(readings.attempts)} times with every answer refused, then said "${FAILURE_WORDS}…" with one Retry control — and none of the ${String(readings.readings.length)} page readings said "${MISSING_WORDS}"; the same run started again and Retry drew "${drawnAgain.epic.title}" again through the dev server's own /api proxy. The refusal is the tab's own (abort with connectionrefused), because the page here is served by a dev server that proxies /api: a stopped server does not answer through a proxy, it refuses the connection.`,
      )
    } finally {
      await answering.interrupt()
    }
  } catch (error) {
    run.rows.fail(
      'I1',
      `${error instanceof Error ? error.message : String(error)}; the page read: ${await pageWords(page)}`,
    )
  }
}

/**
 * What the page did while the factory could not answer: that it said it was loading while it tried,
 * that it then named the failure with one Retry control, and that it never called the epic missing.
 */
interface BusyFactoryReadings {
  readonly attempts: number
  readonly retryControls: number
  readonly neverMissing: boolean
  readonly readings: readonly string[]
}

/**
 * The page reloaded with every `/api` read refused, which is what a browser meets when the server that
 * answers them is gone. The refusal is dealt by the tab rather than by the dev server's proxy, because
 * a proxy answers 500 for a server it cannot reach and a person's browser never has one in the way.
 */
async function readingsWhileTheFactoryIsGone(page: Page): Promise<BusyFactoryReadings> {
  const asked: string[] = []
  const countingAsks = (request: Request): void => {
    if (new URL(request.url()).pathname === WORKSPACE_PATH) {
      asked.push(request.url())
    }
  }
  const refusingTheApi = async (route: Route): Promise<void> => {
    await route.abort('connectionrefused')
  }
  page.on('request', countingAsks)
  await page.route(API_ROUTES, refusingTheApi)
  try {
    await page.reload({ waitUntil: 'domcontentloaded' })
    const whileItTried = await pageWordsUntil(
      page,
      LOADING_WORDS,
      LOADING_TIME_BUDGET_MS,
      `the page to say "${LOADING_WORDS}"`,
    )
    const onceItSaidSo = await pageWordsUntil(
      page,
      FAILURE_WORDS,
      FAILURE_TIME_BUDGET_MS,
      'the page to say what the factory did not answer',
    )
    return {
      attempts: asked.length,
      retryControls: await page.getByRole('button', { name: RETRY }).count(),
      neverMissing: [...whileItTried, ...onceItSaidSo].every(
        (reading) => !reading.includes(MISSING_WORDS),
      ),
      readings: [...whileItTried, ...onceItSaidSo],
    }
  } finally {
    page.off('request', countingAsks)
    await page.unroute(API_ROUTES, refusingTheApi)
  }
}

function sandboxFactoryRun(run: RehearsalRun): FactoryRun {
  return new FactoryRun({
    name: 'epic-page',
    port: REHEARSAL_PORTS.epicPageBff,
    args: [
      '--agent=connected',
      '--data=sandbox',
      '--issues=json',
      '--port',
      String(REHEARSAL_PORTS.epicPageBff),
      '--release',
    ],
    copyDirectory: run.paths.copyDirectory,
    runDirectory: run.paths.runDirectory,
  })
}

function portsInUse(): number | undefined {
  return [REHEARSAL_PORTS.epicPageBff, REHEARSAL_PORTS.epicPage].find((port) =>
    portIsListening(port),
  )
}

/**
 * Opens one page of a tab that may reload itself before it finishes loading: the load the row asked to
 * wait for is interrupted by the reload, so this waits only for the document to be committed and
 * leaves what happened to the load events the row counts.
 */
async function openTabThatMayReload(page: Page, address: string, pathname: string): Promise<void> {
  await page.goto(`${address}${pathname}`, { waitUntil: 'commit' })
  await page.locator('body').waitFor({ state: 'attached', timeout: 30_000 })
}

/**
 * Every reading of the page until it says one thing, so a row can say what the page said on the way: a
 * page that drew "Epic not found" before it drew an error is exactly the failure the row is about.
 */
async function pageWordsUntil(
  page: Page,
  words: string,
  budgetMs: number,
  waited: string,
): Promise<readonly string[]> {
  const readings: string[] = []
  await waitFor(
    async () => {
      const reading = await textOf(page)
      readings.push(reading)
      return reading.includes(words) ? true : undefined
    },
    budgetMs,
    waited,
  )
  return readings
}

async function pageWords(page: Page): Promise<string> {
  return (await textOf(page)).replaceAll('\n', ' | ').slice(0, 400)
}
