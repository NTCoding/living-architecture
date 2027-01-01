import { chromium, type Browser, type Locator, type Page } from 'playwright'
import { sleep } from './rehearse-processes'
import type { RehearsalLog } from './rehearse-tally'

const VIEWPORT = { width: 1440, height: 900 } as const
const PAGE_PAUSE_MS = 600
const PLATE_PAUSE_MS = 700
const RELOAD_PAUSE_MS = 900
const NO_TEXT = ''

/**
 * The browser the rehearsal drives every page row in, opened at the wide desktop viewport the design
 * system is laid out for.
 * @riviere-role external-client-model
 */
export interface RehearsalBrowser {
  readonly browser: Browser
  readonly page: Page
}

/**
 * Opens the one browser a phase drives, so every page of a phase is the same page a person has open.
 * @riviere-role external-client-service
 */
export async function openRehearsalBrowser(): Promise<RehearsalBrowser> {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: VIEWPORT })
  const page = await context.newPage()
  return { browser, page }
}

/**
 * One of the eight stages, as the list of stages on the page shows it.
 */
export interface SelectedStage {
  readonly ordinal: number
  readonly label: string
}

/** The stages in the order in which the page lists them. */
export const STAGE_LABELS = [
  'Problem definition',
  'Solution exploration',
  'PRD',
  'Architecture',
  'Dogfooding',
  'Delivery planning',
  'Ticket creation',
  'Planning complete',
]

/** The list of stages beside the document of an epic. */
export const STAGE_RAIL = '[aria-label="Planning stages"]'

/** The comments beside the document of an epic. */
export const COMMENTS = 'aside[aria-label="Comments on the document"]'

/**
 * The stage that the page shows, read from the list of stages rather than from the epic, so a row
 * about the page is proven by the page.
 */
export async function selectedStageOf(page: Page): Promise<SelectedStage | undefined> {
  const rows = page.locator(`${STAGE_RAIL} li`)
  const marks = await rows.evaluateAll((items) =>
    items.map((item) => item.querySelector('[aria-current="page"]') !== null),
  )
  const index = marks.indexOf(true)
  const label = STAGE_LABELS[index]
  return label === undefined ? undefined : { ordinal: index + 1, label }
}

/**
 * Opens one page of a run and waits until its frame is drawn, so the next thing read is the page
 * rather than the shell it is drawn in.
 * @riviere-role external-client-service
 */
export async function openPage(page: Page, baseUrl: string, pathname: string): Promise<void> {
  await page.goto(`${baseUrl}${pathname}`, { waitUntil: 'domcontentloaded' })
  await page.locator('nav, aside, header').first().waitFor({ state: 'visible', timeout: 30_000 })
  await sleep(PAGE_PAUSE_MS)
}

/** @riviere-role external-client-service */
export async function reloadPage(
  page: Page,
  milliseconds: number = RELOAD_PAUSE_MS,
): Promise<void> {
  await page.reload({ waitUntil: 'domcontentloaded' })
  await sleep(milliseconds)
}

/** @riviere-role external-client-service */
export async function textOf(page: Page): Promise<string> {
  return (await page.textContent('body')) ?? NO_TEXT
}

/**
 * What the top of the page says about the planning agent, or nothing when it says nothing.
 */
export async function agentPillOf(page: Page): Promise<string | undefined> {
  const pill = page
    .locator('header')
    .getByText(/^Planning agent/u)
    .first()
  if ((await pill.count()) === 0) {
    return undefined
  }
  return (await pill.innerText()).trim()
}

/** The tab that takes the place of the comments while they are closed. */
export function closedCommentsTab(page: Page): Locator {
  return page.getByRole('button', { name: /^(?:Comments|\d+ open comments?)$/u, expanded: false })
}

/**
 * Opens one comment thread's plate in the margin, saying what the margin read when it could not be
 * opened, because a plate that is not drawn is the row's evidence.
 */
export async function openThreadPlate(
  page: Page,
  threadId: string,
  log: RehearsalLog,
): Promise<boolean> {
  const commentsTab = closedCommentsTab(page)
  if ((await commentsTab.count()) > 0) {
    await commentsTab.click()
    await sleep(PLATE_PAUSE_MS)
  }
  const plate = page.locator(`[data-testid="thread-card-${threadId}"]`)
  const show = plate.getByRole('button', { expanded: false })
  if ((await show.count()) > 0) {
    await show.click()
    await sleep(PAGE_PAUSE_MS)
    return true
  }
  if ((await plate.count()) > 0) {
    return true
  }
  const margin = page.locator(COMMENTS)
  const marginText =
    (await margin.count()) > 0 ? await margin.innerText() : '(the margin is not drawn)'
  log.say(`  could not open ${threadId}; the margin read: ${marginText.replaceAll('\n', ' | ')}`)
  return false
}
