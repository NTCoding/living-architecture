import { chromium } from 'playwright'
import { afterAll, describe, expect, it } from 'vitest'
import { FACTORY_URL, screenshotPath, startFactoryServer } from './support/factory-server'
import {
  findTextContrastMeasurements,
  findTextContrastViolations,
  formatTextContrastViolation,
} from './support/text-contrast'

const EPIC = 'software-factory-ux'
const WORKSPACE_SCROLLER_ANCHOR = '[data-plate-area="threads"]'
const RESOLVED_THREAD_IDS = ['T-03', 'T-06', 'T-09', 'T-12', 'T-15', 'T-18', 'T-21', 'T-24']
const UNBROKEN_WORD = /\S{200}/
const VIEWPORTS = [
  { label: '1440x900', width: 1440, height: 900 },
  { label: '1280x800', width: 1280, height: 800 },
]

const CONTRAST_ROUTES = [
  '/__design-system',
  '/__mockups/all-stages',
  '/__mockups/stage-flow',
  '/__mockups/comment-section',
  '/__mockups/working-indicator',
]

const REVIEW_VERDICTS = ['NEEDS WORK', 'WORTH KEEPING', 'CHOSEN']

const BELOW_MINIMUM_CONTRAST = 4.5

class FactoryE2eExpectationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FactoryE2eExpectationError'
  }
}

const consoleErrors: string[] = []

const server = await startFactoryServer()
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await context.newPage()

page.on('console', (message) => {
  if (message.type() === 'error') {
    consoleErrors.push(message.text())
  }
})
page.on('pageerror', (error) => {
  consoleErrors.push(error.message)
})

async function pageText(): Promise<string> {
  const text = await page.textContent('body')
  if (text === null) {
    throw new FactoryE2eExpectationError('The factory page has no body text.')
  }
  return text
}

async function waitForText(needle: string): Promise<string> {
  await page.waitForFunction(
    (text: string) => document.body.innerText.toLowerCase().includes(text.toLowerCase()),
    needle,
    { timeout: 20000 },
  )
  return pageText()
}

async function open(path: string): Promise<void> {
  await page.goto(`${FACTORY_URL}${path}`, { waitUntil: 'domcontentloaded' })
  await page.locator('nav, aside, header').first().waitFor({ state: 'visible', timeout: 20000 })
}

async function stageSignalColour(): Promise<string> {
  return page.evaluate(() => {
    const signal = [...document.querySelectorAll('span')].find((element) => {
      const label = element.textContent
      return typeof label === 'string' && /^STAGE \d+ OF \d+ · /.test(label.trim())
    })
    if (signal === undefined) {
      throw new FactoryE2eExpectationError('The stage signal is missing from the workspace.')
    }
    return getComputedStyle(signal).color
  })
}

async function pageHeights(): Promise<{ readonly document: number; readonly body: number }> {
  return page.evaluate(() => ({
    document: document.documentElement.scrollHeight,
    body: document.body.scrollHeight,
  }))
}

async function marginViewportSizes(): Promise<{
  readonly clientHeight: number
  readonly scrollHeight: number
}> {
  return page.evaluate((selector: string) => {
    const scrollsOnItsOwn = (element: Element): boolean =>
      element.scrollHeight > element.clientHeight && getComputedStyle(element).overflowY === 'auto'
    const nearestScroller = (element: Element | null): Element | null => {
      if (element === null || scrollsOnItsOwn(element)) {
        return element
      }
      return nearestScroller(element.parentElement)
    }
    const anchor = document.querySelector(selector)
    const viewport = nearestScroller(anchor)
    if (viewport === null) {
      return { clientHeight: 0, scrollHeight: 0 }
    }
    return { clientHeight: viewport.clientHeight, scrollHeight: viewport.scrollHeight }
  }, WORKSPACE_SCROLLER_ANCHOR)
}

async function marginScrollHeight(): Promise<number> {
  return page.evaluate((selector: string) => {
    const area = document.querySelector(selector)
    if (area === null) {
      throw new FactoryE2eExpectationError('The comment margin plate area is missing.')
    }
    return area.scrollHeight
  }, WORKSPACE_SCROLLER_ANCHOR)
}

async function waitForMarginGrowth(previousScrollHeight: number): Promise<void> {
  await page.waitForFunction(
    (input: { readonly selector: string; readonly previousScrollHeight: number }) => {
      const area = document.querySelector(input.selector)
      return area !== null && area.scrollHeight !== input.previousScrollHeight
    },
    { selector: WORKSPACE_SCROLLER_ANCHOR, previousScrollHeight },
    { timeout: 20000 },
  )
}

async function elementWidths(
  testId: string,
): Promise<{ readonly clientWidth: number; readonly scrollWidth: number }> {
  return page.evaluate((id: string) => {
    const element = document.querySelector(`[data-testid="${id}"]`)
    if (element === null) {
      throw new FactoryE2eExpectationError(`The message ${id} is missing.`)
    }
    return { clientWidth: element.clientWidth, scrollWidth: element.scrollWidth }
  }, testId)
}

async function resolvedPlateCounts(): Promise<readonly number[]> {
  const counts: number[] = []
  for (const threadId of RESOLVED_THREAD_IDS) {
    counts.push(await page.locator(`[data-testid="thread-card-${threadId}"]`).count())
  }
  return counts
}

async function openEpicPrdWithEveryThread(): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(`/epics/${EPIC}?doc=prd`)
  await waitForText('Threads (25)')
}

async function plateOffsetsFromPassages(): Promise<readonly number[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('[data-plate-id]')].flatMap((plate) => {
      const plateId = plate.getAttribute('data-plate-id')
      const passage =
        plateId === null ? null : document.querySelector(`[data-thread-id="${plateId}"]`)
      if (passage === null) {
        return []
      }
      const offset = plate.getBoundingClientRect().top - passage.getBoundingClientRect().top
      return [Math.round(offset)]
    }),
  )
}

// The document column scrolls inside its own row of the shell, so the page never moves and the
// plates have to follow the column instead. Halfway is enough for every plate that starts level to
// leave the top of the row with the passage it is about.
async function scrollDocumentColumnToHalfway(): Promise<void> {
  const scrolledTo = await page.evaluate(() => {
    const scrollsOnItsOwn = (element: Element): boolean =>
      element.scrollHeight > element.clientHeight && getComputedStyle(element).overflowY === 'auto'
    const nearestScroller = (element: Element | null): Element | null => {
      if (element === null || scrollsOnItsOwn(element)) {
        return element
      }
      return nearestScroller(element.parentElement)
    }
    const passage = document.querySelector('[data-thread-id]')
    const scroller = nearestScroller(passage?.parentElement ?? null)
    if (scroller === null) {
      return null
    }
    scroller.scrollTop = Math.round((scroller.scrollHeight - scroller.clientHeight) / 2)
    return scroller.scrollTop
  })
  if (scrolledTo === null) {
    throw new FactoryE2eExpectationError('The document column does not scroll on its own.')
  }
  expect(scrolledTo).toBeGreaterThan(0)
  await page.waitForTimeout(300)
}

afterAll(async () => {
  await browser.close()
  server.kill()
})

describe('the factory web app on the live BFF', () => {
  it('shows every epic on the all epics board', async () => {
    await open('/')

    expect(await waitForText('Software Factory UX')).toContain('All Epics')
  })

  it('groups the planning board by five groups and stage by stage', async () => {
    await open('/planning')
    await waitForText('Planning Board')

    await page.getByRole('button', { name: /ALL STAGES/i }).click()

    expect(await waitForText('03 PRD')).toContain('01 Problem')
  })

  it('opens an epic workspace with its planning documents and the milestone tickets task creation made', async () => {
    await open(`/epics/${EPIC}`)
    expect(await waitForText('Stages (8)')).toContain('EP-15')
    expect(await waitForText('Software Factory UX')).not.toContain('GITHUB ISSUE TRACKER')

    await page.getByRole('listitem').filter({ hasText: 'Task creation' }).click()

    expect(await waitForText('M1 ·')).toContain('GITHUB ISSUE TRACKER')
  })

  it('draws the epic code button, the sync control and no save control', async () => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(`/epics/${EPIC}?doc=prd`)
    await waitForText('Stages (8)')

    expect(await page.getByRole('button', { name: 'EP-15' }).getAttribute('aria-haspopup')).toBe(
      'menu',
    )
    expect(await page.getByRole('button', { name: 'Agent synced' }).count()).toBe(1)
    expect(await page.getByRole('button', { name: /save/i }).count()).toBe(0)
    expect(await page.getByText('unsaved').count()).toBe(0)
  })

  it('signals the stage with the one colour the stage flow mockup uses', async () => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(`/epics/${EPIC}?doc=prd`)
    await waitForText('Stages (8)')
    const realStageColour = await stageSignalColour()

    await open('/__mockups/stage-flow?step=6')

    expect(realStageColour).toBe(await stageSignalColour())
  })

  it('keeps every margin plate at or below the passage it is about and the first one level', async () => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(`/epics/${EPIC}?doc=prd`)
    await waitForText('Stages (8)')
    await page.waitForTimeout(500)

    const offsets = await plateOffsetsFromPassages()

    expect(offsets.length).toBeGreaterThan(0)
    expect(offsets.filter((offset) => offset > 0).length).toBeGreaterThan(0)
    expect(Math.min(...offsets)).toBe(0)
    expect(offsets.filter((offset) => offset < 0)).toStrictEqual([])
  })

  it('keeps every margin plate on its passage while the document column scrolls', async () => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(`/epics/${EPIC}?doc=prd`)
    await waitForText('Stages (8)')

    // At 1440 by 700 the workspace row keeps its margin open while being taller than its viewport
    // and scrolling inside its one scroll container, so the margin plates move with the prose
    // passages and never drift.
    await page.setViewportSize({ width: 1440, height: 700 })
    await page.waitForTimeout(400)
    const columnOffsets = await plateOffsetsFromPassages()

    await scrollDocumentColumnToHalfway()
    const scrolledOffsets = await plateOffsetsFromPassages()

    expect(Math.min(...columnOffsets)).toBe(0)
    expect(scrolledOffsets).toStrictEqual(columnOffsets)
    expect(await pageHeights()).toStrictEqual({ document: 700, body: 700 })
  })

  it('scrolls twenty five comment threads inside the margin viewport', async () => {
    await openEpicPrdWithEveryThread()

    const viewportSizes = await marginViewportSizes()

    expect(viewportSizes.scrollHeight).toBeGreaterThan(viewportSizes.clientHeight)
  })

  it('holds the page height while a thread, a long message, and the composer grow', async () => {
    await openEpicPrdWithEveryThread()
    const before = await pageHeights()
    const marginBeforeExpanding = await marginScrollHeight()

    await page.getByRole('button', { name: 'Show thread T-01' }).click()
    await waitForMarginGrowth(marginBeforeExpanding)
    await page.waitForTimeout(250)
    const afterExpandingThread = await pageHeights()
    const marginAfterExpandingThread = await marginScrollHeight()

    await page.getByRole('button', { name: 'Show thread T-04' }).click()
    await waitForMarginGrowth(marginAfterExpandingThread)
    const marginAfterExpandingSecondThread = await marginScrollHeight()
    await page.getByRole('button', { name: 'Show the whole message t-04-m02' }).click()
    await waitForMarginGrowth(marginAfterExpandingSecondThread)
    await page.waitForTimeout(250)
    const afterRevealingLongMessage = await pageHeights()
    const marginAfterRevealingLongMessage = await marginScrollHeight()

    const composer = page.getByLabel('Reply to T-01')
    await composer.click()
    await composer.pressSequentially(
      Array.from({ length: 20 }, (_, line) => `line ${String(line + 1)}`).join('\n'),
    )
    await waitForMarginGrowth(marginAfterRevealingLongMessage)
    await page.waitForTimeout(250)
    const afterTypingTwentyLines = await pageHeights()

    expect(afterExpandingThread).toStrictEqual(before)
    expect(afterRevealingLongMessage).toStrictEqual(before)
    expect(afterTypingTwentyLines).toStrictEqual(before)
  })

  it('removes every resolved plate when resolved threads are hidden and brings them back', async () => {
    await openEpicPrdWithEveryThread()

    expect(await resolvedPlateCounts()).toStrictEqual([0, 0, 0, 0, 0, 0, 0, 0])

    await page.getByRole('button', { name: 'Show resolved (8)' }).click()
    await page.locator('[data-testid="thread-card-T-03"]').waitFor({ state: 'visible' })

    expect(await resolvedPlateCounts()).toStrictEqual([1, 1, 1, 1, 1, 1, 1, 1])

    await page.getByRole('button', { name: 'Hide resolved (8)' }).click()
    await page.locator('[data-testid="thread-card-T-03"]').waitFor({ state: 'detached' })

    expect(await resolvedPlateCounts()).toStrictEqual([0, 0, 0, 0, 0, 0, 0, 0])
  })

  it('wraps a two hundred character unbroken word in the plate and the full size view', async () => {
    await openEpicPrdWithEveryThread()

    await page.getByRole('button', { name: 'Show thread T-07' }).click()
    await page.locator('[data-testid="thread-message-t-07-m03"]').waitFor({ state: 'visible' })

    const plateText = await page.getByTestId('thread-message-t-07-m03').innerText()
    const plateWidths = await elementWidths('thread-message-t-07-m03')

    expect(UNBROKEN_WORD.test(plateText)).toBe(true)
    expect(plateWidths.scrollWidth).toBe(plateWidths.clientWidth)

    await page.getByRole('button', { name: 'Open T-07 full size' }).click()
    await page.locator('[data-testid="full-thread-message-t-07-m03"]').waitFor({ state: 'visible' })

    const fullSizeWidths = await elementWidths('full-thread-message-t-07-m03')

    expect(fullSizeWidths.scrollWidth).toBe(fullSizeWidths.clientWidth)
  })

  it('switches the in progress board between board and list, and opens run details', async () => {
    await open('/in-progress')
    expect(await waitForText('Human Review')).toContain('Implementing')

    await page.getByRole('button', { name: /^LIST$/i }).click()
    await page.getByTestId('list-run-409').waitFor({ state: 'visible', timeout: 20000 })
    await page.getByTestId('list-run-409').click()

    expect(await waitForText('Step Duration Timeline')).toContain('#409')
  })

  it('loads the telemetry tabs on the run details page', async () => {
    await open('/in-progress/issue-409-1')
    await waitForText('Step Duration Timeline')

    await page.getByRole('tab', { name: /Spans & Tokens/i }).click()

    expect(await waitForText('Total Tokens:')).toContain('Total Tokens:')
  })

  it('shows the shipped archive', async () => {
    await open('/shipped')

    expect(await waitForText('Phase 12')).toContain('Shipped')
  })

  it('shows the items waiting on the director', async () => {
    await open('/inbox')

    expect(await waitForText('URGENCY')).toContain('Items Waiting on You')
  })

  it('shows the design system workbench', async () => {
    await open('/__design-system')

    expect(await waitForText('Living CAD')).toContain('Living CAD')
  })

  it('keeps every mockup text run at or above 4.5:1 and 10.5px', async () => {
    await page.setViewportSize({ width: 1440, height: 900 })
    const failures: string[] = []

    for (const route of CONTRAST_ROUTES) {
      await open(route)
      const violations = await findTextContrastViolations(page)
      failures.push(...violations.map((violation) => formatTextContrastViolation(route, violation)))
    }

    expect(failures.join('\n')).toBe('')
  })

  // The working indicator options tint their panel, which would drop the approved amber and teal
  // text tones under 4.5:1 if the verdict sat straight on it. The mockup gives each verdict its
  // own surface instead of changing the tone, so this test pins both halves: the ratio the chips
  // measure, and the fact that the amber chip is still the colour the epic workspace signals the
  // stage with.
  it('holds the review verdicts above 4.5:1 while still drawing the approved stage tone', async () => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(`/epics/${EPIC}?doc=prd`)
    await waitForText('Stages (8)')
    const approvedStageColour = await stageSignalColour()

    await open('/__mockups/working-indicator')
    const verdicts = (await findTextContrastMeasurements(page)).filter((measurement) =>
      REVIEW_VERDICTS.includes(measurement.text),
    )
    const belowMinimum = verdicts
      .filter((verdict) => verdict.ratio < BELOW_MINIMUM_CONTRAST)
      .map(
        (verdict) =>
          `${verdict.text} ${verdict.ratio.toFixed(2)}:1 ${verdict.colour} on ${verdict.background}`,
      )
    const amberColours = [
      ...new Set(
        verdicts
          .filter((verdict) => verdict.text === 'NEEDS WORK')
          .map((verdict) => verdict.colour),
      ),
    ]

    expect(verdicts.map((verdict) => verdict.text)).toStrictEqual([
      'NEEDS WORK',
      'NEEDS WORK',
      'WORTH KEEPING',
      'CHOSEN',
      'WORTH KEEPING',
      'NEEDS WORK',
    ])
    expect(belowMinimum).toStrictEqual([])
    expect(amberColours).toStrictEqual([approvedStageColour])
  })

  it('captures a screenshot of every screen at both viewports', async () => {
    const screens = [
      { name: 'all-epics', path: '/', ready: 'Software Factory UX' },
      { name: 'planning-board', path: '/planning', ready: 'Planning Board' },
      {
        name: 'epic-workspace',
        path: `/epics/${EPIC}`,
        ready: 'Stages (8)',
      },
      { name: 'execution-board', path: '/in-progress', ready: '#409' },
      { name: 'run-details', path: '/in-progress/issue-409-1', ready: 'Step Duration Timeline' },
      { name: 'shipped-archive', path: '/shipped', ready: 'Phase 12' },
      { name: 'inbox', path: '/inbox', ready: 'URGENCY' },
      { name: 'design-system', path: '/__design-system', ready: 'Living CAD' },
    ]
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      for (const screen of screens) {
        await open(screen.path)
        await waitForText(screen.ready)
        await page.waitForTimeout(300)
        await page.screenshot({ path: screenshotPath(screen.name, viewport.label), fullPage: true })
      }
    }

    expect(VIEWPORTS).toHaveLength(2)
  })

  it('reports no console or page errors during the journey', () => {
    expect(consoleErrors).toStrictEqual([])
  })
})
