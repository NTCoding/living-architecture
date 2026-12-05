import { chromium, type Browser, type Page } from 'playwright'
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
 * What the stage bar says the page is at: which stage of the eight, and its label.
 * @riviere-role external-client-model
 */
export interface StageLabel {
  readonly ordinal: number
  readonly count: number
  readonly label: string
}

const STAGE_LABELS = [
  'PROBLEM DEFINITION',
  'SOLUTION EXPLORATION',
  'PRD',
  'ARCHITECTURE',
  'DOGFOODING',
  'DELIVERY PLANNING',
  'TASK CREATION',
  'PLANNING COMPLETE',
]

const STAGE_BAR = /STAGE (\d+) OF (\d+) · ([A-Z ]+)/u

/**
 * The stage the page says it is at, read from the stage bar rather than from the epic, so a row about
 * the bar is proven by the bar.
 * @riviere-role external-client-service
 */
export function stageLabelText(text: string): StageLabel | undefined {
  const matched = STAGE_BAR.exec(text)
  if (matched === null) {
    return undefined
  }
  const spoken = String(matched[3])
  const label = STAGE_LABELS.filter((candidate) => spoken.startsWith(candidate)).sort(
    (earlier, later) => later.length - earlier.length,
  )[0]
  return {
    ordinal: Number(matched[1]),
    count: Number(matched[2]),
    label: label ?? spoken.trim(),
  }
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
 * What the agent pill in the page header says, or nothing when the header draws no pill.
 * @riviere-role external-client-service
 */
export async function agentPillOf(page: Page): Promise<string | undefined> {
  const pill = page.locator('header [aria-label^="AGENT"]').first()
  if ((await pill.count()) === 0) {
    return undefined
  }
  return (await pill.innerText()).trim()
}

/**
 * Opens one comment thread's plate in the margin, saying what the margin read when it could not be
 * opened, because a plate that is not drawn is the row's evidence.
 * @riviere-role external-client-service
 */
export async function openThreadPlate(
  page: Page,
  threadId: string,
  log: RehearsalLog,
): Promise<boolean> {
  const commentsTab = page.getByRole('button', { name: 'Comments', exact: true })
  if ((await commentsTab.count()) > 0) {
    await commentsTab.click()
    await sleep(PLATE_PAUSE_MS)
  }
  const show = page.getByRole('button', { name: `Show thread ${threadId}` })
  if ((await show.count()) > 0) {
    await show.click()
    await sleep(PAGE_PAUSE_MS)
    return true
  }
  const plate = page.locator(`[data-testid="thread-card-${threadId}"]`)
  if ((await plate.count()) > 0) {
    return true
  }
  const margin = page.locator('aside[aria-label="Document margin threads"]')
  const marginText =
    (await margin.count()) > 0 ? await margin.innerText() : '(the margin is not drawn)'
  log.say(`  could not open ${threadId}; the margin read: ${marginText.replaceAll('\n', ' | ')}`)
  return false
}
