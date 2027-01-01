import { existsSync, rmSync } from 'node:fs'
import { afterAll, describe, expect, it } from 'vitest'
import { openFactoryPage } from './support/factory-page'
import { SCREENS } from './support/factory-screens'
import { screenshotPath } from './support/factory-server'
import {
  findTextContrastViolations,
  formatTextContrastViolation,
  type TextContrastViolation,
} from './support/text-contrast'

const VIEWPORTS = [
  { label: '1440x900', width: 1440, height: 900 },
  { label: '1280x800', width: 1280, height: 800 },
]

const SCREENSHOTS = VIEWPORTS.flatMap((viewport) =>
  SCREENS.map((screen) => ({
    screen,
    viewport,
    file: screenshotPath(screen.name, viewport.label),
  })),
)

const { page, pageErrors, open, waitForText, close } = await openFactoryPage('boards', 4849)

async function textViolationsOnEveryScreen(
  reason: TextContrastViolation['reason'],
): Promise<string> {
  await page.setViewportSize({ width: 1440, height: 900 })
  const violations: string[] = []
  for (const screen of SCREENS) {
    await open(screen.path)
    await waitForText(screen.ready)
    const found = await findTextContrastViolations(page)
    violations.push(
      ...found
        .filter((violation) => violation.reason === reason)
        .map((violation) => formatTextContrastViolation(screen.path, violation)),
    )
  }
  return violations.join('\n')
}

afterAll(async () => {
  await close()
})

describe('All epics board', () => {
  it('shows the epic “Software Factory UX” on the board “All epics”', async () => {
    await open('/')

    expect(await waitForText('Software Factory UX')).toContain('All epics')
  })
})

describe('Planning board', () => {
  it('shows one column per stage after a click on “All stages”', async () => {
    await open('/planning')
    await waitForText('Every epic that is being planned')

    await page.getByRole('button', { name: 'All stages' }).click()

    expect(await waitForText('3. PRD')).toContain('1. Problem definition')
  })
})

describe('In progress board', () => {
  it('groups the runs in progress by their status', async () => {
    await open('/in-progress')

    expect(await waitForText('Your review')).toContain('Implementing')
  })

  it('opens the details of the run that is clicked in the list of runs', async () => {
    await open('/in-progress')
    await page.getByRole('button', { name: 'List' }).click()

    await page.getByRole('button', { name: '#409', exact: true }).click()

    expect(await waitForText('What the agents did')).toContain('#409')
  })
})

describe('Run details', () => {
  it('shows how many tokens the agents used', async () => {
    await open('/in-progress/issue-409-1')
    await waitForText('What the agents did')

    expect(await waitForText('tokens in total')).toContain('74,300 tokens in total')
  })
})

describe('Shipped archive', () => {
  it('shows the shipped epics', async () => {
    await open('/shipped')

    expect(await waitForText('Phase 12')).toContain('Shipped')
  })
})

describe('Inbox', () => {
  it('shows the items that wait on the person', async () => {
    await open('/inbox')

    expect(await waitForText('Questions for you')).toContain('Ready for your review')
  })
})

describe('Design system workbench', () => {
  it('shows the parts that every page is made of', async () => {
    await open('/__design-system')

    expect(await waitForText('Design system')).toContain('Column with a card')
  })
})

describe('Every screen', () => {
  it('gives all text a contrast of at least 4.5:1', async () => {
    expect(await textViolationsOnEveryScreen('below-minimum-contrast')).toBe('')
  })

  it('shows no text smaller than 13px', async () => {
    expect(await textViolationsOnEveryScreen('below-minimum-size')).toBe('')
  })

  it('writes a screenshot file of every screen at both viewports', async () => {
    SCREENSHOTS.forEach(({ file }) => {
      rmSync(file, { force: true })
    })

    for (const { screen, viewport, file } of SCREENSHOTS) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      await open(screen.path)
      await waitForText(screen.ready)
      await page.waitForTimeout(300)
      await page.screenshot({ path: file, fullPage: true })
    }

    expect(SCREENSHOTS.map(({ file }) => file).filter((file) => !existsSync(file))).toStrictEqual(
      [],
    )
  })

  it('reports no console or page errors', () => {
    expect(pageErrors).toStrictEqual([])
  })
})
