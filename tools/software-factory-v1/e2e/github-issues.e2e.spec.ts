import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { openFactoryPage } from './support/factory-page'

const EPIC_PATH = '/epics/role-check-incremental-cache'
const NEW_DELIVERABLES = [
  '### M3: The cache is easy to follow',
  '#### D3.1: Print the age of the cache',
  '#### D3.2: Report the cache hits',
]

const { factory, page, pageErrors, open, close } = await openFactoryPage('github-issues', 4855)
const seen = { returned: '', withoutAgent: '', withAgent: '', shipped: '' }

function stageLabel(stageNumber: number) {
  return page.getByText(`STAGE ${String(stageNumber)} OF 8`).first()
}

async function returnToDeliveryPlanning(): Promise<void> {
  await open(`${EPIC_PATH}?stage=delivery-planning`)
  await page.getByRole('button', { name: 'Return to this stage' }).click()
  await page.getByRole('button', { name: 'Return', exact: true }).click()
  await page.getByRole('button', { name: 'APPROVE' }).waitFor()
  seen.returned = await stageLabel(6).innerText()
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
  await returnToDeliveryPlanning()
  await addTheDeliverables()
  await page.getByRole('button', { name: 'APPROVE' }).click()
  const notice = page.getByText('deliverables have their GitHub issue.')
  await notice.waitFor()
  seen.withoutAgent = await notice.innerText()
  factory.startStandInAgent()
  await notice.waitFor({ state: 'detached' })
  await page.getByText('Report the cache hits').first().waitFor()
  seen.withAgent = await page.locator('main').innerText()
  await page.getByRole('button', { name: 'APPROVE' }).click()
  await page.getByRole('button', { name: 'Mark as shipped' }).click()
  await page.getByRole('button', { name: 'Mark as shipped' }).waitFor({ state: 'detached' })
  await open('/shipped')
  await page.getByText('Role Check Incremental Cache').first().waitFor()
  seen.shipped = await page.locator('main').innerText()
})

afterAll(async () => {
  await close()
})

describe('GitHub issues of an epic', () => {
  it('takes a finished epic back to the stage the person returns to', () => {
    expect(seen.returned).toContain('STAGE 6 OF 8')
  })

  it('lists the deliverables that wait for an issue while no agent runs', () => {
    expect(seen.withoutAgent).toBe(
      '6 of 8 deliverables have their GitHub issue. Still waiting: D3.1, D3.2. Start your agent in this repository and tell it to connect to the factory. It begins by itself.',
    )
  })

  it.each(['#553', '#554'])('shows issue %s once the agent has opened it', (issue) => {
    expect(seen.withAgent).toContain(issue)
  })

  it('moves the epic to the archive after a click on “Mark as shipped”', () => {
    expect(seen.shipped).toContain('Role Check Incremental Cache')
  })

  it('reports no console or page errors', () => {
    expect(pageErrors).toStrictEqual([])
  })
})
