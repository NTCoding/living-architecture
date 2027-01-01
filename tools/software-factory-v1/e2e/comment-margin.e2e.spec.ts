import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import {
  closedThread,
  elementWidths,
  growTheMargin,
  marginScrollerHeights,
  pageHeights,
  plateOffsetsFromPassages,
  scrollDocumentColumnToHalfway,
} from './support/comment-margin'
import { openFactoryPage } from './support/factory-page'
import { EPIC } from './support/factory-screens'

const RESOLVED_THREAD_IDS = ['T-03', 'T-06', 'T-09', 'T-12', 'T-15', 'T-18', 'T-21', 'T-24']
const UNBROKEN_WORD = /\S{200}/
const TWENTY_LINES = Array.from({ length: 20 }, (_, line) => `line ${String(line + 1)}`).join('\n')

const { page, pageErrors, open, waitForText, close } = await openFactoryPage('comment-margin', 4853)

async function resolvedPlateCounts(): Promise<readonly number[]> {
  return Promise.all(
    RESOLVED_THREAD_IDS.map((threadId) => page.getByTestId(`thread-card-${threadId}`).count()),
  )
}

async function showResolvedThreads(): Promise<void> {
  await page.getByRole('button', { name: 'Show 8 resolved' }).click()
  await page.getByTestId('thread-card-T-03').waitFor({ state: 'visible' })
}

async function openThread(threadId: string): Promise<void> {
  await closedThread(page, threadId).click()
}

async function openThreadWithAnUnbrokenWord(): Promise<void> {
  await openThread('T-07')
  await page.getByTestId('thread-message-t-07-m03').waitFor({ state: 'visible' })
}

beforeEach(async () => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(`/epics/${EPIC}?doc=prd`)
  await waitForText('17 open')
  await page.waitForTimeout(500)
})

afterAll(async () => {
  await close()
})

describe('Comment margin of the epic workspace', () => {
  it('places the topmost plate level with its passage', async () => {
    expect(Math.min(...(await plateOffsetsFromPassages(page)))).toBe(0)
  })

  it('places no plate above its passage', async () => {
    const offsets = await plateOffsetsFromPassages(page)

    expect(offsets.length).toBeGreaterThan(0)
    expect(offsets.filter((offset) => offset < 0)).toStrictEqual([])
  })

  it('moves a plate that has no room beside its passage below it', async () => {
    const offsets = await plateOffsetsFromPassages(page)

    expect(offsets.filter((offset) => offset > 0).length).toBeGreaterThan(0)
  })

  it('keeps every plate at the same distance from its passage while the document scrolls', async () => {
    await page.setViewportSize({ width: 1440, height: 700 })
    await page.waitForTimeout(400)
    const offsetsBeforeScrolling = await plateOffsetsFromPassages(page)

    await scrollDocumentColumnToHalfway(page)

    expect(Math.min(...offsetsBeforeScrolling)).toBe(0)
    expect(await plateOffsetsFromPassages(page)).toStrictEqual(offsetsBeforeScrolling)
  })

  it('keeps the page as high as the window while the document scrolls', async () => {
    await page.setViewportSize({ width: 1440, height: 700 })
    await page.waitForTimeout(400)

    await scrollDocumentColumnToHalfway(page)

    expect(await pageHeights(page)).toStrictEqual({ document: 700, body: 700 })
  })

  it('scrolls twenty-five comment threads inside the margin', async () => {
    const { scrollHeight, clientHeight } = await marginScrollerHeights(page)

    expect(scrollHeight).toBeGreaterThan(clientHeight)
  })

  it('keeps the height of the page when a comment thread opens', async () => {
    const before = await pageHeights(page)

    await growTheMargin(page, () => openThread('T-01'))

    expect(await pageHeights(page)).toStrictEqual(before)
  })

  it('keeps the height of the page when a long message is shown in full', async () => {
    const before = await pageHeights(page)
    await growTheMargin(page, () => openThread('T-04'))

    await growTheMargin(page, () =>
      page
        .getByTestId('thread-card-T-04')
        .getByRole('button', { name: 'Show all' })
        .first()
        .click(),
    )

    expect(await pageHeights(page)).toStrictEqual(before)
  })

  it('keeps the height of the page when a reply grows to twenty lines', async () => {
    const before = await pageHeights(page)
    await growTheMargin(page, () => openThread('T-01'))
    const composer = page.getByTestId('thread-card-T-01').getByLabel('Your reply')
    await composer.click()

    await growTheMargin(page, () => composer.pressSequentially(TWENTY_LINES))

    expect(await pageHeights(page)).toStrictEqual(before)
  })

  it('hides the resolved threads when the document opens', async () => {
    expect(await resolvedPlateCounts()).toStrictEqual([0, 0, 0, 0, 0, 0, 0, 0])
  })

  it('shows the resolved threads after a click on “Show 8 resolved”', async () => {
    await showResolvedThreads()

    expect(await resolvedPlateCounts()).toStrictEqual([1, 1, 1, 1, 1, 1, 1, 1])
  })

  it('hides the resolved threads again after a click on “Hide 8 resolved”', async () => {
    await showResolvedThreads()

    await page.getByRole('button', { name: 'Hide 8 resolved' }).click()
    await page.getByTestId('thread-card-T-03').waitFor({ state: 'detached' })

    expect(await resolvedPlateCounts()).toStrictEqual([0, 0, 0, 0, 0, 0, 0, 0])
  })

  it('wraps an unbroken word of 200 characters inside the plate', async () => {
    await openThreadWithAnUnbrokenWord()

    const widths = await elementWidths(page.getByTestId('thread-message-t-07-m03'))

    expect(await page.getByTestId('thread-message-t-07-m03').innerText()).toMatch(UNBROKEN_WORD)
    expect(widths.scrollWidth).toBe(widths.clientWidth)
  })

  it('wraps an unbroken word of 200 characters inside the full-size thread', async () => {
    await openThreadWithAnUnbrokenWord()

    await page.getByRole('button', { name: 'Open in full size' }).click()
    const message = page.getByRole('dialog').getByTestId('thread-message-t-07-m03')
    await message.waitFor({ state: 'visible' })

    const widths = await elementWidths(message)
    expect(widths.scrollWidth).toBe(widths.clientWidth)
  })

  it('reports no console or page errors', () => {
    expect(pageErrors).toStrictEqual([])
  })
})
