import type { Page } from 'playwright'

const ANSWER_FIELDS = '.cad-read-crown-sheet textarea[aria-label]'
const OPENING_QUESTIONS = 4
const FOLLOW_UP_QUESTIONS = 2

async function answerEveryQuestion(page: Page, expectedCount: number): Promise<void> {
  await page.waitForFunction(
    ({ fields, count }) => document.querySelectorAll(fields).length === count,
    { fields: ANSWER_FIELDS, count: expectedCount },
  )
  for (const answer of await page.locator(ANSWER_FIELDS).all()) {
    await answer.fill('The maintainer, every morning, before any other work starts.')
  }
  await page.getByRole('button', { name: 'Send the answers' }).click()
}

export async function createEpic(page: Page, title: string): Promise<void> {
  await page.getByRole('button', { name: '+ New Epic' }).click()
  await page.locator('#new-epic-title').fill(title)
  await page.locator('#new-epic-summary').fill('One queue that shows what waits on me.')
  await page.getByRole('button', { name: 'Create Epic' }).click()
}

export async function answerBothRounds(page: Page): Promise<void> {
  await answerEveryQuestion(page, OPENING_QUESTIONS)
  await answerEveryQuestion(page, FOLLOW_UP_QUESTIONS)
}
