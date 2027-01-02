import type { Page } from 'playwright'
import { FactoryE2eError } from './factory-server'

const MARGIN_PLATE_AREA = '[data-plate-area="threads"]'

export interface ScrollerHeights {
  readonly clientHeight: number
  readonly scrollHeight: number
}

export async function pageHeights(
  page: Page,
): Promise<{ readonly document: number; readonly body: number }> {
  return page.evaluate(() => ({
    document: document.documentElement.scrollHeight,
    body: document.body.scrollHeight,
  }))
}

async function measureNearestScroller(
  page: Page,
  input: readonly [string, boolean, boolean],
): Promise<ScrollerHeights> {
  const heights = await page.evaluate(
    ([selector, fromParent, scrollToHalf]: readonly [string, boolean, boolean]) => {
      const scrollsOnItsOwn = (element: Element): boolean =>
        element.scrollHeight > element.clientHeight &&
        getComputedStyle(element).overflowY === 'auto'
      const nearestScroller = (element: Element | null): Element | null => {
        if (element === null || scrollsOnItsOwn(element)) {
          return element
        }
        return nearestScroller(element.parentElement)
      }
      const target = document.querySelector(selector)
      const scroller = nearestScroller(fromParent ? (target?.parentElement ?? null) : target)
      if (scroller === null) {
        return null
      }
      if (scrollToHalf) {
        scroller.scrollTop = Math.round((scroller.scrollHeight - scroller.clientHeight) / 2)
      }
      return { clientHeight: scroller.clientHeight, scrollHeight: scroller.scrollHeight }
    },
    input,
  )
  if (heights === null) {
    throw new FactoryE2eError(`Nothing around ${input[0]} scrolls on its own.`)
  }
  return heights
}

export async function marginScrollerHeights(page: Page): Promise<ScrollerHeights> {
  return measureNearestScroller(page, [MARGIN_PLATE_AREA, false, false])
}

export async function scrollDocumentColumnToHalfway(page: Page): Promise<void> {
  await measureNearestScroller(page, ['[data-thread-ids]', true, true])
  await page.waitForTimeout(300)
}

export async function clickThatGrowsTheMargin(page: Page, buttonName: string): Promise<void> {
  await growTheMargin(page, () => page.getByRole('button', { name: buttonName }).click())
}

export async function growTheMargin(page: Page, action: () => Promise<void>): Promise<void> {
  const previousScrollHeight = await page
    .locator(MARGIN_PLATE_AREA)
    .evaluate((area) => area.scrollHeight)
  await action()
  await page.waitForFunction(
    (input: { readonly selector: string; readonly previousScrollHeight: number }) => {
      const area = document.querySelector(input.selector)
      return area !== null && area.scrollHeight !== input.previousScrollHeight
    },
    { selector: MARGIN_PLATE_AREA, previousScrollHeight },
  )
  await page.waitForTimeout(250)
}

export async function elementWidths(
  page: Page,
  testId: string,
): Promise<{ readonly clientWidth: number; readonly scrollWidth: number }> {
  return page.getByTestId(testId).evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
  }))
}

export async function plateOffsetsFromPassages(page: Page): Promise<readonly number[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('[data-plate-id]')].flatMap((plate) => {
      const plateId = plate.getAttribute('data-plate-id')
      const passage =
        plateId === null ? null : document.querySelector(`[data-thread-ids~="${plateId}"]`)
      if (passage === null) {
        return []
      }
      const offset = plate.getBoundingClientRect().top - passage.getBoundingClientRect().top
      // Math.round turns a small negative offset into -0, which is not the same as 0 in a test.
      return [Math.round(offset) + 0]
    }),
  )
}
