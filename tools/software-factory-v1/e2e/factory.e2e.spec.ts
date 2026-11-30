import { chromium } from 'playwright'
import { afterAll, describe, expect, it } from 'vitest'
import { FACTORY_URL, screenshotPath, startFactoryServer } from './support/factory-server'
import { findTextContrastViolations, formatTextContrastViolation } from './support/text-contrast'

const EPIC = 'software-factory-ux'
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

afterAll(async () => {
  await browser.close()
  server.kill()
})

describe('the factory web app on the live BFF', () => {
  it('shows every epic on the all epics board', async () => {
    await open('/')

    expect(await waitForText('Software Factory UX')).toContain('All Epics')
  })

  it('groups the planning board by five stages and by ten stages', async () => {
    await open('/planning')
    await waitForText('Planning Board')

    await page.getByRole('button', { name: /ALL 10 STAGES/i }).click()

    expect(await waitForText('04 PRD Approval')).toContain('01 Problem')
  })

  it('opens an epic workspace with its planning documents and tickets', async () => {
    await open(`/epics/${EPIC}`)
    expect(await waitForText('Stages (10)')).toContain('PLANNING STAGES')

    await page.getByRole('tab', { name: /tickets/i }).click()

    expect(await waitForText('Milestone Tickets')).toContain('Milestone Tickets')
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

  it('captures a screenshot of every screen at both viewports', async () => {
    const screens = [
      { name: 'all-epics', path: '/', ready: 'Software Factory UX' },
      { name: 'planning-board', path: '/planning', ready: 'Planning Board' },
      {
        name: 'epic-workspace',
        path: `/epics/${EPIC}`,
        ready: 'Stages (10)',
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
