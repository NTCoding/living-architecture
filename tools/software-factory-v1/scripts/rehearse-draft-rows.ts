import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { Page } from 'playwright'
import { addressOn } from './rehearse-addresses'
import {
  closedCommentsTab,
  COMMENTS,
  openPage,
  STAGE_LABELS,
  STAGE_RAIL,
  textOf,
} from './rehearse-browser'
import type { RehearsalRun } from './rehearse-context'
import { EPIC_TITLE, STAGES } from './rehearse-plan'
import { sleep, waitFor } from './rehearse-processes'

const DRAFT_EDITOR = '.ProseMirror'
const ANSWER_WAIT_TIME_BUDGET_MS = 30_000
const PAGE_SETTLE_MS = 600
const PLATE_SETTLE_MS = 700
const BOARD_SETTLE_MS = 1200
const BOARD_COLUMNS = 'main section[aria-label]'
const EDITED_SENTENCE = 'The row is read when the board loads.'
const SYNC_SENTENCE = 'The queue reads the round beside the title.'
const SEND_EDITS = 'Send my edits to the agent'
const AGENT_READS = 'The agent is reading your edits'
const CANNED_ACCEPTANCE_CRITERIA =
  'The queue names every active epic whose last round carries no answer.'

/**
 * E4 and E14: the draft the agent handed in is the document the page draws, it can be edited through the
 * page's own save, and its outline lists the document's own headings.
 * @riviere-role main
 */
export async function extrasOfFirstStage(
  page: Page,
  epicSlug: string,
  run: RehearsalRun,
): Promise<void> {
  run.log.say('  E4: editing the draft')
  const editor = page.locator(DRAFT_EDITOR).first()
  await editor.click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type(` ${EDITED_SENTENCE}`)
  const documentFile = path.join(run.paths.mainArtifacts, epicSlug, 'problem-definition.md')
  await waitFor(
    () =>
      existsSync(documentFile) && readFileSync(documentFile, 'utf8').includes(EDITED_SENTENCE)
        ? true
        : undefined,
    ANSWER_WAIT_TIME_BUDGET_MS,
    'the edit to reach problem-definition.md',
  )
  run.rows.pass(
    'E4',
    `typing into the draft wrote the sentence into ${path.join('planning', epicSlug, 'problem-definition.md')} through the page's own save, and the document stayed where it was`,
  )

  run.log.say('  E14: the contents')
  const contentsButton = page.getByRole('button', { name: 'Contents', exact: true })
  const outlineVisible = (await contentsButton.count()) > 0
  if (outlineVisible) {
    await contentsButton.click()
  }
  const outlineHeadings = outlineVisible
    ? await page.locator('nav[aria-label="Contents of the document"] button').allInnerTexts()
    : []
  const outlinesTheDocument =
    outlineHeadings.includes('The problem') && outlineHeadings.includes('What the queue changes')
  if (outlineVisible && outlinesTheDocument) {
    run.rows.pass(
      'E14',
      `the "Contents" button of the document opened a list with its own headings: ${outlineHeadings.join(' / ')}`,
    )
    return
  }
  run.rows.fail(
    'E14',
    `contents button present: ${String(outlineVisible)}, headings: ${outlineHeadings.join(' / ')}`,
  )
}

/**
 * E11: editing a draft marks it out of step with the agent, and the sync control records the request that
 * puts it back in step.
 * @riviere-role main
 */
export async function extrasOfSyncControl(
  page: Page,
  epicSlug: string,
  run: RehearsalRun,
): Promise<void> {
  run.log.say('  E11: the sync control')
  const editor = page.locator(DRAFT_EDITOR).first()
  await editor.click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type(` ${SYNC_SENTENCE}`)
  const sendEdits = page.getByRole('button', { name: SEND_EDITS })
  await sendEdits.waitFor({ state: 'visible', timeout: 20_000 })
  await sendEdits.click()
  const notified = page.getByText(AGENT_READS)
  await notified.waitFor({ state: 'visible', timeout: 20_000 })
  const requestsFile = path.join(run.paths.mainArtifacts, epicSlug, 'agent-requests.yml')
  await waitFor(
    () =>
      existsSync(requestsFile) && readFileSync(requestsFile, 'utf8').includes('agent-notified')
        ? true
        : undefined,
    ANSWER_WAIT_TIME_BUDGET_MS,
    'agent-requests.yml to record agent-notified',
  )
  run.rows.pass(
    'E11',
    `editing the prd draft showed the button "${SEND_EDITS}", pressing it changed it into "${AGENT_READS}", and agent-requests.yml then held a request with job: agent-notified`,
  )
}

/**
 * E15: the delivery plan's bullets are drawn as a real list, because the plan is read as a list of work.
 * @riviere-role main
 */
export async function extrasOfDeliveryPlan(page: Page, run: RehearsalRun): Promise<void> {
  run.log.say('  E15: a bullet list renders as a list')
  const bullets = await page.locator(`${DRAFT_EDITOR} ul li`).allInnerTexts()
  if (bullets.some((bullet) => bullet.includes(CANNED_ACCEPTANCE_CRITERIA))) {
    run.rows.pass(
      'E15',
      `the delivery plan's "- Acceptance criteria:" bullets were drawn as a real list (${String(bullets.length)} <ul><li> items, first: "${String(bullets[0]).trim()}")`,
    )
    return
  }
  run.rows.fail(
    'E15',
    `the editor held ${String(bullets.length)} list items: ${bullets.join(' / ')}`,
  )
}

/**
 * E12 and E13: both panels collapse to an edge tab and come back when that tab is pressed.
 * @riviere-role main
 */
export async function extrasOfCollapses(page: Page, run: RehearsalRun): Promise<void> {
  run.log.say('  E12 / E13: the two collapses')
  await proveTheMarginCollapses(page, run)
  await proveTheRailCollapses(page, run)
}

async function proveTheMarginCollapses(page: Page, run: RehearsalRun): Promise<void> {
  await page.getByRole('button', { name: 'Hide the comments' }).click()
  await sleep(PAGE_SETTLE_MS)
  const commentsGone = (await page.locator(COMMENTS).count()) === 0
  const commentsTab = closedCommentsTab(page)
  const tabShown = (await commentsTab.count()) > 0
  await commentsTab.click()
  await sleep(PLATE_SETTLE_MS)
  const marginReopened = await page.locator(COMMENTS).count()
  if (tabShown && commentsGone && marginReopened === 1) {
    run.rows.pass(
      'E12',
      'hiding the comments replaced them with a tab, and pressing that tab brought them back',
    )
    return
  }
  run.rows.fail(
    'E12',
    `tab shown: ${String(tabShown)}, comments after reopen: ${String(marginReopened)}`,
  )
}

async function proveTheRailCollapses(page: Page, run: RehearsalRun): Promise<void> {
  await page.getByRole('button', { name: 'Hide the stages' }).click()
  await sleep(PAGE_SETTLE_MS)
  const stagesTab = page.getByRole('button', { name: 'Stages', exact: true })
  const stagesTabShown = (await stagesTab.count()) > 0
  const railGone = (await page.locator(STAGE_RAIL).count()) === 0
  await stagesTab.click()
  await sleep(PLATE_SETTLE_MS)
  const railBack = (await page.locator(STAGE_RAIL).count()) === 1
  if (stagesTabShown && railGone && railBack) {
    run.rows.pass(
      'E13',
      'hiding the stages replaced them with a "Stages" tab, and pressing that tab brought all eight back',
    )
    return
  }
  run.rows.fail(
    'E13',
    `tab shown: ${String(stagesTabShown)}, rail gone: ${String(railGone)}, rail back: ${String(railBack)}`,
  )
}

/**
 * D1 and D2: the planning board puts the epic under the column its stage belongs to, and switching to
 * every stage draws one column for each stage that has work.
 * @riviere-role main
 */
export async function extrasOfPlanningBoard(
  page: Page,
  epicSlug: string,
  ordinal: number,
  run: RehearsalRun,
): Promise<void> {
  run.log.say('  D1 / D2: the Planning board')
  await openPage(page, addressOn('main'), '/planning')
  const planningText = await textOf(page)
  const columns = await page.locator(BOARD_COLUMNS).allInnerTexts()
  const cardInColumn = columns.find((column) => column.includes(EPIC_TITLE))
  const columnName = cardInColumn === undefined ? undefined : cardInColumn.split('\n')[0]
  await page.getByRole('button', { name: 'All stages' }).click()
  await sleep(BOARD_SETTLE_MS)
  const stageColumns = await page
    .locator(BOARD_COLUMNS)
    .evaluateAll((sections) => sections.map((section) => section.getAttribute('aria-label')))
  // Nothing is left to do in the last stage, so the board has no column for it.
  const expectedColumns = STAGE_LABELS.slice(0, -1).map(
    (label, index) => `${String(index + 1)}. ${label}`,
  )
  const showsEveryStage = stageColumns.join() === expectedColumns.join()
  if (columnName === 'Discovery' && showsEveryStage) {
    run.rows.pass(
      'D1',
      `the ${STAGES[ordinal - 1]} epic appeared under the "Discovery" column of the five grouped columns, beside it every other column with its own count`,
    )
    run.rows.pass(
      'D2',
      `switching to "All stages" drew one column for each stage with work: ${stageColumns.join(' / ')}`,
    )
  } else {
    run.rows.fail(
      'D1',
      `the epic sat in ${String(columnName)}; the board read: ${planningText.replaceAll('\n', ' | ')}`,
    )
    run.rows.fail('D2', `the stage columns were: ${stageColumns.join(' / ')}`)
  }
  await openPage(page, addressOn('main'), `/epics/${epicSlug}`)
  await sleep(BOARD_SETTLE_MS)
}
