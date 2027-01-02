import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { openFactoryPage } from './support/factory-page'
import { screenshotPath } from './support/factory-server'

const { page, pageErrors, open, close } = await openFactoryPage('build-ticket', 4856)
const seen = {
  blocked: '',
  notStarted: '',
  models: '',
  plan: '',
  changedPlan: '',
  findings: '',
  fixes: '',
  finished: '',
  question: '',
  answered: '',
  carriedOn: '',
}

async function capture(name: string): Promise<void> {
  await page.screenshot({ path: screenshotPath(`build-ticket-${name}`, 'desktop') })
}

async function pageWith(text: string): Promise<string> {
  await page.getByText(text).first().waitFor()
  return page.locator('main').innerText()
}

async function openConversation(title: string): Promise<void> {
  const conversation = page.getByRole('button', { name: title })
  if (!(await conversation.isVisible())) {
    await page.getByRole('button', { name: /^Agent conversations/u }).click()
  }
  await conversation.click()
}

async function say(words: string): Promise<void> {
  await page.getByLabel('Your message').fill(words)
  await page.getByRole('button', { name: 'Send' }).click()
}

async function lookAtQueuedTickets(): Promise<void> {
  await open('/in-progress/queued/512')
  seen.blocked = await pageWith('has to be finished first')
  await open('/in-progress')
  await page.getByRole('button', { name: /Hash the source files/u }).click()
  seen.notStarted = await pageWith('Not started')
}

async function implementTicket(): Promise<void> {
  await page.getByRole('button', { name: 'Implement this ticket' }).click()
  const dialog = page.getByRole('dialog', { name: 'Implement issue #511' })
  await dialog.getByRole('button', { name: /^Model deepseek/u }).click()
  await dialog.getByRole('button', { name: 'Favourite kimi-k3' }).click()
  seen.models = await dialog.innerText()
  await capture('start')
  await dialog.getByRole('button', { name: 'kimi-k3', exact: true }).click()
  await dialog.getByRole('button', { name: 'Implement', exact: true }).click()
}

async function approvePlan(): Promise<void> {
  await pageWith('The plan needs your approval')
  await openConversation('The plan is ready')
  seen.plan = await pageWith('Can I implement this plan?')
  await capture('plan')
  await say('Use SHA-256.')
  seen.changedPlan = await pageWith('This is new: Use SHA-256.')
  await page.getByRole('button', { name: 'Approve' }).click()
}

async function approveFixes(): Promise<void> {
  await pageWith('The fixes need your approval')
  await openConversation('The review has 2 findings')
  seen.findings = await pageWith('Can I do this?')
  await capture('findings')
  await page.getByRole('button', { name: 'Approve' }).click()
  seen.finished = await pageWith('is ready for your review')
  await capture('finished')
  await page.getByRole('button', { name: /^Review findings/u }).click()
  seen.fixes = await pageWith('How it was fixed')
  await capture('fixes')
}

async function talkWithAgent(): Promise<void> {
  await open('/in-progress/issue-411-1')
  await openConversation('3 old snapshot files')
  await say('How big are these files?')
  seen.question = await pageWith('no agent can look that up')
  await capture('question')
  await say('Delete them.')
  await pageWith("Thanks. I'll do that.")
  seen.answered = await pageWith('1 unresolved')
  await openConversation('Show which stages a workflow skips')
  await say('No.')
  seen.carriedOn = await pageWith('AI review 1')
}

beforeAll(async () => {
  await lookAtQueuedTickets()
  await implementTicket()
  await approvePlan()
  await approveFixes()
  await talkWithAgent()
})

afterAll(async () => {
  await close()
})

describe('Implementing a ticket from the page', () => {
  it('shows what blocks a ticket', () => {
    expect(seen.blocked).toContain('Hash the source files of a package')
    expect(seen.blocked).toContain('has to be finished first')
  })

  it('shows what the factory does with a ticket before it starts', () => {
    expect(seen.notStarted).toContain('An agent writes the code and opens a pull request')
  })

  it('puts a favourite above the other models', () => {
    expect(seen.models).toMatch(/FAVOURITES\s+kimi-k3\s+OPENCODE GO/u)
  })

  it('shows the plan of the ticket that was started', () => {
    expect(seen.plan).toContain('Read the whole plan')
  })

  it('shows the message of the person and what the agent did with it', () => {
    expect(seen.changedPlan).toMatch(/YOU\s+Use SHA-256\.\s+\d+:\d+\s+PLANNER\s+I changed it\./u)
  })

  it('shows the findings of the first review', () => {
    expect(seen.findings).toMatch(/AI review 1\s+\S+\s+2 findings\s+Fix\s+stopped/u)
  })

  it('shows every review round with its fix', () => {
    expect(seen.finished).toMatch(
      /AI review 1[\s\S]+Fix[\s\S]+2 fixed[\s\S]+AI review 2[\s\S]+approved/u,
    )
    expect(seen.finished).toContain('All 4 AI reviewers approved it')
  })

  it('shows what the review found and how the agents fixed it', () => {
    expect(seen.fixes).toContain(
      'The order of the files differs between macOS and Linux, and so does the hash.',
    )
    expect(seen.fixes).toContain('The files are sorted by their path before the hash is made.')
  })

  it('answers a question of the person and keeps the conversation open', () => {
    expect(seen.question).toContain('2 unresolved')
  })

  it('resolves a conversation once the person says what to do', () => {
    expect(seen.answered).toContain('The agent needs an answer from you.')
  })

  it('carries on once every conversation is resolved', () => {
    expect(seen.carriedOn).toContain('0 unresolved')
  })

  it('has no errors in the browser', () => {
    expect(pageErrors).toStrictEqual([])
  })
})
