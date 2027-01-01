import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { openFactoryPage } from './support/factory-page'

const EPIC_PATH = '/epics/role-check-incremental-cache'
const NEW_DELIVERABLES = [
  '### M3: The cache is easy to follow',
  '#### D3.1: Print the age of the cache',
  '#### D3.2: Report the cache hits',
]

const { factory, page, pageErrors, open, close } = await openFactoryPage('github-issues', 4855)
const seen = { returned: '', withoutAgent: '', withAgent: '', warning: '', shipped: '' }

async function reopenDeliveryPlanning(): Promise<void> {
  await open(`${EPIC_PATH}?stage=delivery-planning`)
  await page.getByRole('button', { name: 'Reopen this stage' }).click()
  await page.getByRole('button', { name: 'Reopen', exact: true }).click()
  await page.getByRole('button', { name: 'Approve' }).waitFor()
  seen.returned = await page
    .getByLabel('Planning stages')
    .locator('[aria-current="page"]')
    .innerText()
}

async function addTheDeliverables(): Promise<void> {
  await page.locator('.ProseMirror p').last().click()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  const saved = page.waitForResponse(
    (response) => response.request().method() === 'PUT' && response.ok(),
  )
  for (const heading of NEW_DELIVERABLES) {
    await page.keyboard.press('Enter')
    await page.keyboard.type(heading)
  }
  await saved
}

beforeAll(async () => {
  await reopenDeliveryPlanning()
  await addTheDeliverables()
  await page.getByRole('button', { name: 'Approve' }).click()
  const notice = page.getByText('deliverables have their ticket.')
  await notice.waitFor()
  seen.withoutAgent = await notice.innerText()
  factory.startStandInAgent()
  await notice.waitFor({ state: 'detached' })
  await page.getByText('#554').first().waitFor()
  seen.withAgent = await page.locator('main').innerText()
  await page.getByRole('button', { name: 'Approve' }).click()
  await page.getByText('tickets merged').waitFor()
  await page.getByRole('button', { name: 'Mark as shipped' }).click()
  seen.warning = await page.getByRole('dialog').innerText()
  await page.getByRole('button', { name: 'Mark as shipped anyway' }).click()
  await page.getByRole('button', { name: 'Mark as shipped' }).waitFor({ state: 'detached' })
  await open('/shipped')
  await page.getByText('Role Check Incremental Cache').first().waitFor()
  seen.shipped = await page.locator('main').innerText()
})

afterAll(async () => {
  await close()
})

describe('Tickets of an epic', () => {
  it('takes a finished epic back to the stage that the person reopens', () => {
    expect(seen.returned).toContain('Delivery planning')
  })

  it('lists the deliverables that wait for a ticket while no agent runs', () => {
    expect(seen.withoutAgent).toBe(
      '6 of 8 deliverables have their ticket. Still waiting: D3.1, D3.2. Start your agent in this repository and write to it: “Connect to the factory”. It then begins by itself.',
    )
  })

  it.each(['#553', '#554'])('shows ticket %s once the agent has opened it', (issue) => {
    expect(seen.withAgent).toContain(issue)
  })

  it('warns before it ships an epic with open tickets', () => {
    expect(seen.warning).toContain('8 tickets are not merged yet.')
  })

  it('moves the epic to the archive after a click on “Mark as shipped anyway”', () => {
    expect(seen.shipped).toContain('Role Check Incremental Cache')
  })

  it('reports no console or page errors', () => {
    expect(pageErrors).toStrictEqual([])
  })
})
