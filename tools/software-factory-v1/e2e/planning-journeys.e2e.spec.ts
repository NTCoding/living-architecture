import type { Locator } from 'playwright'
import { afterAll, describe, expect, it } from 'vitest'
import { openFactoryPage } from './support/factory-page'
import { EPIC } from './support/factory-screens'

const { factory, page, pageErrors, close } = await openFactoryPage('planning', 4852)
factory.startStandInAgent()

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

async function draftTheProblemDefinitionOfANewEpic(title: string): Promise<void> {
  await page.goto(factory.url)
  await page.getByRole('button', { name: '+ New Epic' }).click()
  await page.locator('#new-epic-title').fill(title)
  await page.locator('#new-epic-summary').fill('One queue that shows what waits on me.')
  await page.getByRole('button', { name: 'Create Epic' }).click()
  await answerEveryQuestion(4)
  await answerEveryQuestion(2)
  await page.getByRole('button', { name: 'Show thread T-01' }).click()
}

async function commentOnTheSecondParagraph(body: string): Promise<Locator> {
  await openPrd()
  await page.locator('.ProseMirror p').nth(1).click({ clickCount: 3 })
  await page.getByRole('button', { name: 'Comment', exact: true }).click()
  await page.getByLabel('New comment body').fill(body)
  await page.getByRole('button', { name: 'Post the comment' }).click()
  const plate = page.getByTestId(/^thread-card-/).filter({ hasText: body })
  await plate.waitFor()
  return plate
}

afterAll(async () => {
  await close()
})

describe('Planning journeys', () => {
  it('disables APPROVE while a comment on the draft of a new epic is open', async () => {
    await draftTheProblemDefinitionOfANewEpic('Find the epic that waits on me')

    expect(await page.getByRole('button', { name: 'APPROVE' }).isDisabled()).toBe(true)
  })

  it('moves a new epic to stage 2 once its problem definition is approved', async () => {
    await draftTheProblemDefinitionOfANewEpic('Find the epic that waits on the agent')

    await page.getByTestId('thread-card-T-01').getByRole('button', { name: 'Resolve' }).click()
    await page.getByRole('button', { name: 'APPROVE' }).click()

    const nextStage = page.getByText(/STAGE 2 OF 8/)
    await nextStage.first().waitFor()
    expect(await nextStage.count()).toBe(1)
  })

  it('shows a comment on the selected words in the margin', async () => {
    const plate = await commentOnTheSecondParagraph('Which reader is this for?')

    expect(await plate.count()).toBe(1)
  })

  it('shows a reply under the comment it answers', async () => {
    const plate = await commentOnTheSecondParagraph('Which reader opens this first?')

    await plate.getByLabel(/^Reply to T-/).fill('The maintainer.')
    await plate.getByRole('button', { name: 'Reply', exact: true }).click()

    const reply = plate.getByText('The maintainer.')
    await reply.waitFor()
    expect(await reply.count()).toBe(1)
  })

  it('removes a comment from the margin once it is resolved', async () => {
    const plate = await commentOnTheSecondParagraph('Which reader has the least time?')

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

  it('reports no console or page errors', () => {
    expect(pageErrors).toStrictEqual([])
  })
})
