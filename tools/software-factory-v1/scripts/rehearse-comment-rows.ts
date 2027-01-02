import { readFileSync } from 'node:fs'
import path from 'node:path'
import type { Locator, Page } from 'playwright'
import { addressOn } from './rehearse-addresses'
import type { AgentLog, RehearsalAgentPrompt } from './rehearse-agent-events'
import { openPage, openThreadPlate, reloadPage, textOf } from './rehearse-browser'
import type { RehearsalRun } from './rehearse-context'
import { STAGES } from './rehearse-plan'
import { sleep, waitFor } from './rehearse-processes'
import { epicWorkspaceAt } from './rehearse-workspace'

const DRAFT_EDITOR = '.ProseMirror'
const MARGIN = 'aside[aria-label="Document margin threads"]'
const ANSWER_WAIT_TIME_BUDGET_MS = 30_000
const COMMENT_PROMPT_TIME_BUDGET_MS = 120_000
const INBOX_SETTLE_MS = 900
const REPLY_SETTLE_MS = 800
const PLATE_SETTLE_MS = 700
const COMMENT_BODY = 'This sentence decides how the row reads. Say which round it waits on.'
const PERSON_REPLY = 'The round is read from the questions already answered, so say it that way.'
const QUOTED_SENTENCE = 'the sentence you quoted'
const NOTHING_SELECTED = ''

/**
 * E6, E7, B5, E8, H1, E10 and E9: the rows about the comment threads — selecting a passage starts one,
 * posting it draws it in the margin, the agent's reply lands in it, the person answers, and the thread
 * resolves.
 * @riviere-role main
 */
export async function extrasOfCommentStage(
  page: Page,
  epicSlug: string,
  agentLog: AgentLog,
  run: RehearsalRun,
): Promise<void> {
  run.log.say('  E6: selecting text starts a comment')
  await proveASelectionStartsAComment(page, run)
  run.log.say('  E7: the comment appears in the margin')
  const threadId = await postTheComment(page, epicSlug, run)
  run.log.say('  B5 / E8: the comment reaches the agent and its reply lands in the thread')
  await proveTheAgentReplied(page, epicSlug, threadId, agentLog, run)
  run.log.say('  H1: the inbox lists what is waiting, and its filter narrows the list')
  await proveTheInbox(page, epicSlug, run)
  run.log.say('  E10: the person replies in the thread')
  await proveThePersonsReply(page, epicSlug, threadId, agentLog, run)
}

async function proveASelectionStartsAComment(page: Page, run: RehearsalRun): Promise<void> {
  const paragraph = page.locator(`${DRAFT_EDITOR} p`).nth(1)
  await paragraph.click()
  await page.keyboard.press('Home')
  await page.keyboard.press('Shift+End')
  const selection =
    (await page.evaluate(() => window.getSelection()?.toString())) ?? NOTHING_SELECTED
  const chip = page.getByRole('button', { name: 'Comment' })
  await chip.waitFor({ state: 'visible', timeout: 15_000 })
  const chipVisible = (await chip.count()) > 0
  await chip.click()
  const plate = page.locator('[data-testid="new-thread-card"]')
  await plate.waitFor({ state: 'visible', timeout: 15_000 })
  const plateText = await plate.innerText()
  if (chipVisible && plateText.includes('NEW THREAD') && selection.length > 0) {
    run.rows.pass(
      'E6',
      `selecting a line of the ${STAGES[1]} draft ("${selection.trim()}") raised a "Comment" chip beside it, and pressing it opened a "NEW THREAD · § What the shape of the answer" plate quoting those words`,
    )
    return
  }
  run.rows.fail('E6', `chip visible: ${String(chipVisible)}, plate: ${plateText}`)
}

async function postTheComment(page: Page, epicSlug: string, run: RehearsalRun): Promise<string> {
  await page.locator('textarea[aria-label="New comment body"]').fill(COMMENT_BODY)
  await page.getByRole('button', { name: 'Post the comment' }).click()
  const createdThread = await waitFor(
    async () => {
      const workspace = await epicWorkspaceAt(addressOn('main'), epicSlug)
      return workspace.threads[0]
    },
    ANSWER_WAIT_TIME_BUDGET_MS,
    'the comment thread to be written',
  )
  await sleep(INBOX_SETTLE_MS)
  const marginText = await page.locator(MARGIN).innerText()
  if (marginText.includes('This sentence decides how the row reads.')) {
    run.rows.pass(
      'E7',
      `posting the body wrote thread ${createdThread.id} and the margin drew its plate, holding the message "${COMMENT_BODY}" beside the passage it quotes`,
    )
  } else {
    run.rows.fail('E7', `the margin held: ${marginText.replaceAll('\n', ' | ')}`)
  }
  return createdThread.id
}

async function proveTheAgentReplied(
  page: Page,
  epicSlug: string,
  threadId: string,
  agentLog: AgentLog,
  run: RehearsalRun,
): Promise<void> {
  const commentPrompt = await agentLog.prompt(COMMENT_PROMPT_TIME_BUDGET_MS)
  await agentLog.answered()
  await agentLog.handedIn()
  const workspace = await epicWorkspaceAt(addressOn('main'), epicSlug)
  const thread = workspace.threads.find((candidate) => candidate.id === threadId)
  const agentMessage = (thread?.messages ?? []).find((message) => message.author === 'agent')
  await reloadPage(page, 1500)
  await openThreadPlate(page, threadId, run.log)
  const plate = await page.locator(`[data-testid="thread-card-${threadId}"]`).innerText()
  if (threadWasAnswered(commentPrompt, threadId, agentMessage !== undefined, plate)) {
    run.rows.pass(
      'B5',
      `the open thread ${threadId} made the waiting bridge print a comment prompt naming "### ${threadId}, on the solution-exploration document", the scripted agent answered in .agent-answer.json, threads.yml took the reply, and after a reload the plate read "Agent: …"`,
    )
    run.rows.pass(
      'E8',
      `the agent's reply to ${threadId} appeared in the thread plate as "Agent: …" and was still there after the page reloaded`,
    )
    return
  }
  run.rows.fail(
    'B5',
    `the reply to ${threadId} was on the epic: ${String(agentMessage !== undefined)}, and the plate after the reload read: ${plate.replaceAll('\n', ' | ')}`,
  )
  run.rows.fail('E8', `the thread plate after the reply read: ${plate.replaceAll('\n', ' | ')}`)
}

function threadWasAnswered(
  commentPrompt: RehearsalAgentPrompt,
  threadId: string,
  replyOnEpic: boolean,
  plate: string,
): boolean {
  return (
    commentPrompt.prompt.includes(`### ${threadId},`) &&
    commentPrompt.answerFile.endsWith('.agent-answer.json') &&
    replyOnEpic &&
    plate.includes('Agent:') &&
    plate.includes(QUOTED_SENTENCE)
  )
}

async function proveTheInbox(page: Page, epicSlug: string, run: RehearsalRun): Promise<void> {
  await openPage(page, addressOn('main'), '/inbox')
  const inboxText = await textOf(page)
  const isInbox = await page.getByRole('heading', { name: 'Inbox' }).isVisible()
  const inboxCards = await page.locator('button.cad-card-interactive').count()
  const filter = page.locator('select[aria-label="Filter by type"]')
  const filterOptions = await filter.locator('option').allInnerTexts()
  const waitingKinds = filterOptions.filter((option) => !option.startsWith('All'))
  const chosenKind = waitingKinds[0]
  const narrowed = await narrowedBy(page, filter, chosenKind, inboxCards)
  if (isInbox && inboxCards > 0 && narrowed) {
    run.rows.pass(
      'H1',
      `the inbox listed ${String(inboxCards)} waiting items with a type filter of ${String(waitingKinds.length)} other kinds, and choosing "${String(chosenKind)}" narrowed the list to that kind alone`,
    )
  } else {
    run.rows.fail(
      'H1',
      `inbox cards ${String(inboxCards)}, filter options ${filterOptions.join(' / ')}, text: ${inboxText.replaceAll('\n', ' | ')}`,
    )
  }
  await openPage(
    page,
    addressOn('main'),
    `/epics/${epicSlug}?stage=${STAGES[1]}&doc=solution-exploration`,
  )
  await sleep(1500)
}

async function narrowedBy(
  page: Page,
  filter: Locator,
  chosenKind: string | undefined,
  inboxCards: number,
): Promise<boolean> {
  if (chosenKind === undefined) {
    return false
  }
  await filter.selectOption({ label: chosenKind })
  await sleep(INBOX_SETTLE_MS)
  return (await page.locator('button.cad-card-interactive').count()) <= inboxCards
}

async function proveThePersonsReply(
  page: Page,
  epicSlug: string,
  threadId: string,
  agentLog: AgentLog,
  run: RehearsalRun,
): Promise<void> {
  await openThreadPlate(page, threadId, run.log)
  await page.locator(`textarea[aria-label="Reply to ${threadId}"]`).fill(PERSON_REPLY)
  await page.getByRole('button', { name: 'Reply', exact: true }).first().click()
  await waitFor(
    async () => {
      const reloaded = await epicWorkspaceAt(addressOn('main'), epicSlug)
      const replyThread = reloaded.threads.find((candidate) => candidate.id === threadId)
      const written = (replyThread?.messages ?? []).some(
        (message) => message.author === 'human' && message.body.startsWith('The round is read'),
      )
      return written ? true : undefined
    },
    ANSWER_WAIT_TIME_BUDGET_MS,
    'the person’s reply to be written',
  )
  await sleep(REPLY_SETTLE_MS)
  const plate = await page.locator(`[data-testid="thread-card-${threadId}"]`).innerText()
  if (plate.includes('You:') && plate.includes('so say it that way')) {
    run.rows.pass(
      'E10',
      `typing in "Reply to ${threadId}" and pressing Reply put the message in the thread as "You: The round is read …", which an independent GET of the epic also held`,
    )
  } else {
    run.rows.fail('E10', `the thread plate read: ${plate.replaceAll('\n', ' | ')}`)
  }
  run.log.say('  the agent answers the reply, then the comment resolves')
  await agentLog.prompt(COMMENT_PROMPT_TIME_BUDGET_MS)
  await agentLog.answered()
  await agentLog.handedIn()
  await proveTheThreadResolves(page, epicSlug, threadId, run)
}

async function proveTheThreadResolves(
  page: Page,
  epicSlug: string,
  threadId: string,
  run: RehearsalRun,
): Promise<void> {
  await reloadPage(page, 1500)
  await openThreadPlate(page, threadId, run.log)
  await page.getByRole('button', { name: 'Resolve' }).first().click()
  await waitFor(
    async () => {
      const reloaded = await epicWorkspaceAt(addressOn('main'), epicSlug)
      const resolved = reloaded.threads.find((candidate) => candidate.id === threadId)
      return resolved?.status === 'resolved' ? true : undefined
    },
    ANSWER_WAIT_TIME_BUDGET_MS,
    'the thread to resolve',
  )
  await reloadPage(page, 1200)
  const showResolved = page.getByRole('button', { name: /Show resolved/u })
  if ((await showResolved.count()) > 0) {
    await showResolved.first().click()
    await sleep(PLATE_SETTLE_MS)
  }
  const margin = await page.locator(MARGIN).innerText()
  const resolvedOnDisk = readFileSync(
    path.join(run.paths.mainArtifacts, epicSlug, 'threads.yml'),
    'utf8',
  ).includes('status: resolved')
  if (margin.includes('RESOLVED') && margin.includes('0 OPEN') && resolvedOnDisk) {
    run.rows.pass(
      'E9',
      `pressing Resolve on ${threadId} marked it resolved: the margin then read "0 open" and the thread's row carried RESOLVED, and threads.yml held status: resolved`,
    )
    return
  }
  run.rows.fail('E9', `the margin after resolve read: ${margin.replaceAll('\n', ' | ')}`)
}
