import { chromium } from 'playwright'
import { afterAll, describe, expect, it } from 'vitest'
import { EPIC } from './support/factory-screens'
import { startFactoryServer } from './support/factory-server'

const NEW_EPIC = 'Find the epic that waits on me'

const factory = await startFactoryServer('planning', 4852)
factory.startStandInAgent()
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.setDefaultTimeout(30_000)

const problems: string[] = []
page.on('console', (message) => {
  if (message.type() === 'error') {
    problems.push(message.text())
  }
})
page.on('pageerror', (error) => {
  problems.push(error.message)
})

async function openPrd(): Promise<void> {
  await page.goto(`${factory.url}/epics/${EPIC}?doc=prd`)
  await page.getByRole('button', { name: 'Show thread T-01' }).waitFor()
}

async function answerEveryQuestion(expectedCount: number): Promise<void> {
  const answers = page.locator('.cad-read-crown-sheet textarea[aria-label]')
  await expect.poll(() => answers.count(), { timeout: 30_000 }).toBe(expectedCount)
  for (const answer of await answers.all()) {
    await answer.fill('The maintainer, every morning, before any other work starts.')
  }
  await page.getByRole('button', { name: 'Send the answers' }).click()
}

afterAll(async () => {
  await browser.close()
  factory.stop()
})

describe('Planning journeys', () => {
  it('takes a new epic from its title to an approved problem definition', async () => {
    await page.goto(factory.url)
    await page.getByRole('button', { name: '+ New Epic' }).click()
    await page.locator('#new-epic-title').fill(NEW_EPIC)
    await page.locator('#new-epic-summary').fill('One queue that shows what waits on me.')
    await page.getByRole('button', { name: 'Create Epic' }).click()

    await answerEveryQuestion(4)
    await answerEveryQuestion(2)
    await page.getByRole('button', { name: 'Show thread T-01' }).click()
    const approve = page.getByRole('button', { name: 'APPROVE' })

    expect(await approve.isDisabled()).toBe(true)

    await page.getByTestId('thread-card-T-01').getByRole('button', { name: 'Resolve' }).click()
    await approve.click()
    const nextStage = page.getByText(/STAGE 2 OF 8/)
    await nextStage.first().waitFor()

    expect(await nextStage.count()).toBe(1)
  })

  it('posts a comment on selected words then replies to it then resolves it', async () => {
    await openPrd()
    await page.locator('.ProseMirror p').nth(1).click({ clickCount: 3 })
    await page.getByRole('button', { name: 'Comment', exact: true }).click()
    await page.getByLabel('New comment body').fill('Which reader is this for?')
    await page.getByRole('button', { name: 'Post the comment' }).click()

    const plate = page.getByTestId('thread-card-T-26')
    await plate.getByText('Which reader is this for?').waitFor()
    await page.getByLabel('Reply to T-26').fill('The maintainer.')
    await plate.getByRole('button', { name: 'Reply', exact: true }).click()
    await plate.getByText('The maintainer.').waitFor()
    await plate.getByRole('button', { name: 'Resolve' }).click()
    await page.getByRole('button', { name: 'Show resolved (9)' }).waitFor()

    expect(await plate.count()).toBe(0)
  })

  it('keeps the quoted words of a comment whose passage has gone', async () => {
    await openPrd()
    await page.getByRole('button', { name: 'Show thread T-02' }).click()

    const plate = page.getByTestId('thread-card-T-02')
    await plate.getByText('amber pulsing badge in the left rail').waitFor()

    expect((await plate.innerText()).toLowerCase()).toContain('passage gone')
  })

  it('shows a factory-plan reply in the open page without a reload', async () => {
    await openPrd()
    const markedRead = page.waitForResponse((response) =>
      response.url().endsWith('/threads/T-01/read'),
    )
    await page.getByRole('button', { name: 'Show thread T-01' }).click()
    await markedRead
    factory.replyThroughFactoryPlan('T-01', EPIC, 'Answered from the command line.')

    const reply = page.getByTestId('thread-card-T-01').getByText('Answered from the command line.')
    await reply.waitFor({ timeout: 5000 })

    expect(await reply.count()).toBe(1)
  })

  it('reports no console or page errors during the journeys', () => {
    expect(problems).toStrictEqual([])
  })
})
