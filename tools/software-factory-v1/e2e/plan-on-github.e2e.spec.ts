import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { openFactoryPage } from './support/factory-page'
import { screenshotPath } from './support/factory-server'

const EPIC = 'role-check-incremental-cache'

const { factory, page, pageErrors, open, close } = await openFactoryPage('plan-on-github', 4857)
const seen = { missing: '', inPullRequest: '', onMain: '', board: '' }

async function summaryWith(text: string): Promise<string> {
  const summary = page.getByRole('region', { name: 'Planning completion summary' })
  await summary.getByText(text).waitFor()
  return summary.innerText()
}

async function capture(name: string): Promise<void> {
  await page.screenshot({ path: screenshotPath(`plan-on-github-${name}`, 'desktop') })
}

beforeAll(async () => {
  await open(`/epics/${EPIC}`)
  seen.missing = await summaryWith('The agents can’t read this plan yet.')
  await capture('missing')
  await page.getByRole('button', { name: 'Open a pull request' }).click()
  seen.inPullRequest = await summaryWith('pull request #')
  await capture('pull-request')
  factory.mergePlan(EPIC)
  await open(`/epics/${EPIC}`)
  seen.onMain = await summaryWith('The plan is on the main branch')
  await capture('on-main')
  await page.getByRole('link', { name: 'Go to the tickets' }).click()
  await page.getByText('Queued').first().waitFor()
  seen.board = page.url()
})

afterAll(async () => {
  await close()
})

describe('The plan of an epic on GitHub', () => {
  it('offers a pull request for a plan that is not on GitHub', () => {
    expect(seen.missing).toContain('Open a pull request')
  })

  it('links to the pull request after the click', () => {
    expect(seen.inPullRequest).toMatch(/Merge pull request #\d+ with the plan/)
  })

  it('offers no other pull request once the plan is merged', () => {
    expect(seen.onMain).not.toContain('Open a pull request')
  })

  it('opens the board with the tickets of the epic', () => {
    expect(seen.board).toContain(`/in-progress?epic=${EPIC}`)
  })

  it('reports no console or page errors', () => {
    expect(pageErrors).toStrictEqual([])
  })
})
