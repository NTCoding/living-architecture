import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { openFactoryPage } from './support/factory-page'
import { screenshotPath } from './support/factory-server'

const { page, pageErrors, open, close } = await openFactoryPage('implement-ticket', 4856)
const seen = { blocked: '', plan: '', changedPlan: '', ready: '', responses: '', finished: '' }

async function capture(name: string): Promise<void> {
  await page.screenshot({ path: screenshotPath(`implement-ticket-${name}`, 'desktop') })
}

async function startTicket(): Promise<void> {
  await open('/in-progress')
  await page.getByRole('button', { name: /^#511/ }).click()
  await page.getByRole('dialog', { name: 'Implement ticket #511' }).waitFor()
  await capture('start')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
}

async function textOfRun(waitForText: string): Promise<string> {
  await page.getByText(waitForText).first().waitFor()
  return page.locator('main').innerText()
}

async function requestChanges(text: string): Promise<void> {
  await page.getByRole('button', { name: 'Request changes' }).click()
  await page.getByLabel('What has to change?').fill(text)
  await page.getByRole('button', { name: 'Send' }).click()
}

async function openBlockedTicket(): Promise<void> {
  await open('/in-progress')
  await page.getByRole('button', { name: /^#512/ }).click()
  seen.blocked = await page.getByRole('dialog').innerText()
}

beforeAll(async () => {
  await openBlockedTicket()
  await capture('blocked')
  await startTicket()
  seen.plan = await textOfRun('Do you approve this plan?')
  await capture('plan')
  await requestChanges('Use SHA-256.')
  seen.changedPlan = await textOfRun('Changed because you wrote:')
  await page.getByRole('button', { name: 'Approve' }).click()
  seen.ready = await textOfRun('is ready for your review')
  await capture('ready')
  await page.getByRole('button', { name: 'Let the agents address the comments' }).click()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  seen.responses = await textOfRun('Do you approve these responses?')
  await capture('responses')
  await page.getByRole('button', { name: 'Approve' }).click()
  seen.finished = await textOfRun('is ready for your review')
})

afterAll(async () => {
  await close()
})

describe('Implementing a ticket from the page', () => {
  it('warns that a ticket waits for another ticket', () => {
    expect(seen.blocked).toContain('Waits for #511.')
  })

  it('shows the plan of the ticket that was started', () => {
    expect(seen.plan).toContain('Plan for issue #511')
  })

  it('shows a new plan with the requested change', () => {
    expect(seen.changedPlan).toContain('Changed because you wrote: Use SHA-256.')
  })

  it('opens a pull request that every reviewer passed', () => {
    expect(seen.ready).toMatch(/Pull request #\d+ is ready for your review/)
    expect(seen.ready).toMatch(/Ticket check\s+Approved/)
  })

  it('shows the responses to the comments on the pull request', () => {
    expect(seen.responses).toContain('Responses to the open comments')
  })

  it('finishes after the responses are approved', () => {
    expect(seen.finished).toContain('Ready for your review')
  })

  it('has no errors in the browser', () => {
    expect(pageErrors).toStrictEqual([])
  })
})
