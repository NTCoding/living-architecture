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

describe('Factory web app', () => {
  it('shows every epic on the all epics board', async () => {
    await open('/')

    expect(await waitForText('Software Factory UX')).toContain('All Epics')
  })

  it('shows one column per stage on the planning board after a click on “ALL STAGES”', async () => {
    await open('/planning')
    await waitForText('Planning Board')

    await page.getByRole('button', { name: /ALL STAGES/i }).click()

    expect(await waitForText('03 PRD')).toContain('01 Problem')
  })

  it('groups the runs in progress by their status', async () => {
    await open('/in-progress')

    expect(await waitForText('Human Review')).toContain('Implementing')
  })

  it('opens the details of the run that is clicked in the list of runs', async () => {
    await open('/in-progress')
    await page.getByRole('button', { name: /^LIST$/i }).click()

    await page.getByTestId('list-run-409').click()

    expect(await waitForText('Step Duration Timeline')).toContain('#409')
  })

  it('shows the token total on the “Spans & Tokens” tab of a run', async () => {
    await open('/in-progress/issue-409-1')
    await waitForText('Step Duration Timeline')

    await page.getByRole('tab', { name: /Spans & Tokens/i }).click()

    expect(await waitForText('Total Tokens:')).toContain('Total Tokens:')
  })

  it('shows the shipped epics in the archive', async () => {
    await open('/shipped')

    expect(await waitForText('Phase 12')).toContain('Shipped')
  })

  it('shows the items waiting on the person in the inbox', async () => {
    await open('/inbox')

    expect(await waitForText('URGENCY')).toContain('Items Waiting on You')
  })

  it('shows the design system workbench', async () => {
    await open('/__design-system')

    expect(await waitForText('Living CAD')).toContain('Living CAD')
  })

  it('gives the text of every screen a contrast of at least 4.5:1', async () => {
    expect(await textViolationsOnEveryScreen('below-minimum-contrast')).toBe('')
  })

  it('shows no text smaller than 10.5px on any screen', async () => {
    expect(await textViolationsOnEveryScreen('below-minimum-size')).toBe('')
  })

  it('captures a screenshot of every screen at both viewports', async () => {
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      for (const screen of SCREENS) {
        await open(screen.path)
        await waitForText(screen.ready)
        await page.waitForTimeout(300)
        await page.screenshot({ path: screenshotPath(screen.name, viewport.label), fullPage: true })
      }
    }

    expect(VIEWPORTS).toHaveLength(2)
  })

  it('reports no console or page errors', () => {
    expect(pageErrors).toStrictEqual([])
  })
})
