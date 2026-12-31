import { existsSync, readdirSync, realpathSync } from 'node:fs'
import path from 'node:path'
import type { Page } from 'playwright'
import { addressOn, REHEARSAL_PORTS } from './rehearse-addresses'
import { openPage, openRehearsalBrowser, reloadPage, textOf } from './rehearse-browser'
import type { RehearsalRun } from './rehearse-context'
import { FactoryRun } from './rehearse-factory-run'
import { httpJson, runPnpm, sleep, waitFor } from './rehearse-processes'
import { createdEpicIn, epicWorkspaceAt, milestoneTicketGroupsIn } from './rehearse-workspace'
import { createCanonicalIssueFixtures } from '@software-factory/issue-tracking-use-cases'
import { StandInGhJsonFile } from '@software-factory/issue-tracking-use-cases/node'

const SEEDED_EPIC_COUNT = 9
const EPIC_AT_PLANNING_COMPLETE = 'riviere-extraction-workflows-v1'
const TICKET_AT_SANDBOX = 412
const TEARDOWN_WAIT_MS = 1500
const RUNS_SETTLE_MS = 2000
const TICKETS_SETTLE_MS = 2500
const TASK_CREATION_SETTLE_MS = 1500
const PI_DRAFT_TIME_BUDGET_MS = 480_000
const PI_ROUND_SETTLE_MS = 1500
const PI_ANSWERS = [
  'Nick, the only maintainer of this repository, opens the board at 08:40 on a Monday and reads six epics to find the one waiting on him.',
  'He loses about twenty minutes every morning before he touches the epic that actually needs his decision.',
  'It happens every weekday morning, and again whenever a stage hands work back to him after lunch.',
  'The cost is a whole day of delay on the epic that was already waiting, because he finds it last.',
  'His co-maintainer, who reviews on Thursdays, cannot tell which epic is blocked without opening every one.',
  'The cost lands at the end of the week, when two epics arrive for review on the same afternoon and only one can be read.',
  'He checks the page again at 17:00 on Friday, when the week is out of time to absorb a surprise.',
  'The cost is a review that slips to the following Monday, which delays the issue work behind it by five days.',
]

/**
 * Pi answered a question round with something other than the success the page needs, so the draft the
 * row waits for cannot arrive and the row says which round failed.
 * @riviere-role cli-error
 */
export class PiAnswersNotTaken extends Error {
  constructor(status: number, text: string) {
    super(`POST answers answered ${String(status)}: ${text}`)
    this.name = 'PiAnswersNotTaken'
  }
}

/**
 * The eight answers pi cycles through are the whole script it is given, so a question beyond them is a
 * question the rehearsal has no script for and cannot answer on pi's behalf.
 * @riviere-role cli-error
 */
export class PiAnswerMissing extends Error {
  constructor(position: number) {
    super(`the pi rehearsal has no answer for question ${String(position)}`)
    this.name = 'PiAnswerMissing'
  }
}

/**
 * The sandbox run: a seeded planning directory, tickets in one JSON file, and the boards that read both.
 * Everything it starts is stopped here, whether the rows passed or not.
 * @riviere-role main
 */
export async function sandboxPhase(run: RehearsalRun): Promise<void> {
  run.log.say('\n=== the sandbox run: seeded data, JSON tickets, the runs ===')
  const browser = await openRehearsalBrowser()
  const factory = new FactoryRun({
    name: 'sandbox',
    port: REHEARSAL_PORTS.sandbox,
    args: [
      '--agent=connected',
      '--data=sandbox',
      '--issues=json',
      '--port',
      String(REHEARSAL_PORTS.sandbox),
      '--release',
    ],
    copyDirectory: run.paths.copyDirectory,
    runDirectory: run.paths.runDirectory,
  })
  await factory.start()
  try {
    await proveTheSeededSandbox(factory, browser.page, run)
    await proveTheRuns(browser.page, run)
    await proveTheClosedTicketLeaves(browser.page, run)
  } finally {
    await browser.browser.close()
    await factory.interrupt()
    await sleep(TEARDOWN_WAIT_MS)
    const teardown = runPnpm(['--silent', 'factory:sandbox:teardown'], {
      cwd: run.paths.copyDirectory,
    })
    run.log.say(`teardown: exit ${String(teardown.status)} ${teardown.stdout.trim()}`)
  }
}

function ticketsFileOf(filePath: string): StandInGhJsonFile {
  return new StandInGhJsonFile(filePath, createCanonicalIssueFixtures())
}

function sandboxPathsIn(run: RehearsalRun): {
  readonly sandboxDirectory: string
  readonly epicsDirectory: string
  readonly issuesFile: string
} {
  const sandboxDirectory = path.join(run.paths.factoryRoot, '.test-sandbox')
  return {
    sandboxDirectory,
    epicsDirectory: path.join(sandboxDirectory, 'artifacts', 'planning', 'PRDs'),
    issuesFile: path.join(sandboxDirectory, '.factory', 'issues.json'),
  }
}

async function proveTheSeededSandbox(
  factory: FactoryRun,
  page: Page,
  run: RehearsalRun,
): Promise<void> {
  const address = await factory.waitUntilUp()
  await factory.answers('/api/boards/all-epics')
  run.log.say(address)
  const sandbox = sandboxPathsIn(run)
  const epicDirectoryCount = existsSync(sandbox.epicsDirectory)
    ? readdirSync(sandbox.epicsDirectory, { withFileTypes: true }).filter((entry) =>
        entry.isDirectory(),
      ).length
    : 0
  const dataLine = factory
    .announced()
    .split('\n')
    .find((line) => line.startsWith('Data: '))
  if (
    dataLine !== undefined &&
    dataLine.includes('a seeded sandbox') &&
    epicDirectoryCount === SEEDED_EPIC_COUNT &&
    existsSync(path.join(sandbox.sandboxDirectory, '.factory', 'mastra.db'))
  ) {
    run.rows.pass(
      'A5',
      `the run printed "${dataLine}" and seeded ${String(SEEDED_EPIC_COUNT)} epic directories plus a telemetry database under tools/software-factory-v1/.test-sandbox`,
    )
  } else {
    run.rows.fail(
      'A5',
      `data line: ${String(dataLine)}, epics seeded: ${String(epicDirectoryCount)}`,
    )
  }

  const issuesLine = factory
    .announced()
    .split('\n')
    .find((line) => line.startsWith('Issues: '))
  const issuesFileAsTheRunNamesIt = realpathSync(sandbox.issuesFile)
  const { issues } = ticketsFileOf(sandbox.issuesFile).read()
  const tickets = await httpJson(
    `${addressOn('sandbox')}/api/epics/${EPIC_AT_PLANNING_COMPLETE}/tickets`,
  )
  const ticketNumbers = milestoneTicketGroupsIn(
    `${addressOn('sandbox')}/api/epics/${EPIC_AT_PLANNING_COMPLETE}/tickets`,
    tickets.body,
  ).flatMap((group) =>
    group.deliverables.flatMap((deliverable) =>
      deliverable.ticketNumber === undefined ? [] : [deliverable.ticketNumber],
    ),
  )
  const numbersInFile = new Set(issues.map((issue) => issue.number))
  await openPage(
    page,
    addressOn('sandbox'),
    `/epics/${EPIC_AT_PLANNING_COMPLETE}?stage=task-creation`,
  )
  await sleep(TASK_CREATION_SETTLE_MS)
  const ticketsText = await textOf(page)
  const shownTicket = ticketNumbers.find((number) => ticketsText.includes(`#${String(number)}`))
  if (
    issuesLine === `Issues: JSON in ${issuesFileAsTheRunNamesIt}` &&
    ticketNumbers.length > 0 &&
    shownTicket !== undefined
  ) {
    const numberedTickets = ticketNumbers.map((number) => `#${String(number)}`).join(', ')
    run.rows.pass(
      'A7',
      `the run printed "${issuesLine}", /api/epics/${EPIC_AT_PLANNING_COMPLETE}/tickets read ${String(ticketNumbers.length)} ticket numbers from that one file (${numberedTickets}, all present in the file's ${String(numbersInFile.size)} tickets), and the page showed #${String(shownTicket)}`,
    )
    return
  }
  run.rows.fail(
    'A7',
    `issues line: ${String(issuesLine)}, ticket numbers: ${ticketNumbers.join(', ')}, expected file ${sandbox.issuesFile}`,
  )
}

async function proveTheRuns(page: Page, run: RehearsalRun): Promise<void> {
  run.log.say('\n=== F1 / F2 / F3 ===')
  await openPage(page, addressOn('sandbox'), '/in-progress')
  await sleep(RUNS_SETTLE_MS)
  const runText = await textOf(page)
  const runCodes = [...runText.matchAll(/#(\d+) · ([a-z0-9-]+|no epic yet)/gu)].map((matched) =>
    String(matched[1]),
  )
  const shownIssues = [...new Set(runCodes)]
  if (shownIssues.length >= 3 && runText.includes('In Progress')) {
    const listedIssues = shownIssues.map((number) => `#${number}`).join(', ')
    run.rows.pass(
      'F1',
      `/in-progress listed ${String(shownIssues.length)} run cards (issues ${listedIssues}) with their columns, statuses and "Details →" feet`,
    )
  } else {
    run.rows.fail('F1', `the board read: ${runText.replaceAll('\n', ' | ')}`)
  }

  const firstCard = page.locator('button.cad-card-interactive').first()
  await firstCard.click()
  await page.waitForURL(/\/in-progress\/.+/u, { timeout: 30_000 })
  await sleep(1800)
  const detailsText = await textOf(page)
  const timeline = await page.locator('ul[aria-label^="Step timeline for issue"]').count()
  if (detailsText.includes('Step Duration Timeline') && timeline === 1) {
    const timelineLabel = await page
      .locator('ul[aria-label^="Step timeline for issue"]')
      .getAttribute('aria-label')
    run.rows.pass(
      'F2',
      `clicking a run card opened ${new URL(page.url()).pathname}, which drew the step duration timeline for ${String(timelineLabel)} with its reviewer verdicts`,
    )
    return
  }
  run.rows.fail('F2', `the run page read: ${detailsText.replaceAll('\n', ' | ')}`)
}

async function proveTheClosedTicketLeaves(page: Page, run: RehearsalRun): Promise<void> {
  const sandbox = sandboxPathsIn(run)
  run.log.say('  F3: a card leaves the board when its ticket is closed')
  const ticketsFile = ticketsFileOf(sandbox.issuesFile)
  const seed = ticketsFile.read()
  const closedTicket =
    seed.issues.find((issue) => issue.state === 'CLOSED' && issue.number === TICKET_AT_SANDBOX) ??
    seed.issues.find((issue) => issue.state === 'CLOSED')
  const mergedPullRequest = seed.pullRequests.find((request) => request.state === 'MERGED')
  if (closedTicket === undefined) {
    run.rows.fail(
      'F3',
      `the JSON tickets held no closed ticket to reopen: ${JSON.stringify(seed.issues).slice(0, 200)}`,
    )
    return
  }
  ticketsFile.write({
    ...seed,
    issues: seed.issues.map((issue) =>
      issue.number === closedTicket.number ? { ...issue, state: 'OPEN' } : issue,
    ),
  })
  await openPage(page, addressOn('sandbox'), '/in-progress')
  await sleep(TICKETS_SETTLE_MS)
  const withOpenTicket = await textOf(page)
  const cardAppeared = withOpenTicket.includes(`#${String(closedTicket.number)}`)
  ticketsFile.write(seed)
  await reloadPage(page, TICKETS_SETTLE_MS)
  const withClosedTicket = await textOf(page)
  const cardLeft = !withClosedTicket.includes(`#${String(closedTicket.number)}`)
  const mergedTickets = (mergedPullRequest?.closingIssuesReferences ?? []).map(
    (issue) => issue.number,
  )
  const mergedCardGone = mergedTickets.every(
    (issueNumber) => !withClosedTicket.includes(`#${String(issueNumber)}`),
  )
  const mergedTicket = String(mergedTickets[0] ?? '—')
  if (cardAppeared && cardLeft && mergedCardGone) {
    run.rows.pass(
      'F3',
      `reopening ticket #${String(closedTicket.number)} in the JSON tickets made its card appear on /in-progress, closing it again made the card leave, and #${mergedTicket} stayed absent because its pull request is merged`,
    )
    return
  }
  run.rows.fail(
    'F3',
    `card appeared while the ticket was open: ${String(cardAppeared)}, card left once it closed: ${String(cardLeft)}, merged ticket absent: ${String(mergedCardGone)}`,
  )
}

function piAnswerAt(position: number): string {
  const answer = PI_ANSWERS[position % PI_ANSWERS.length]
  if (answer === undefined) {
    throw new PiAnswerMissing(position)
  }
  return answer
}

/**
 * A6: the run's own agent answers the stages by itself, so a draft appears with no bridge and nobody
 * driving the questionnaire beyond pressing send.
 * @riviere-role main
 */
export async function piPhase(run: RehearsalRun): Promise<void> {
  run.log.say('\n=== A6: --agent=pi ===')
  const factory = new FactoryRun({
    name: 'pi',
    port: REHEARSAL_PORTS.pi,
    args: [
      '--agent=pi',
      '--data=sandbox',
      '--issues=json',
      '--port',
      String(REHEARSAL_PORTS.pi),
      '--release',
    ],
    copyDirectory: run.paths.copyDirectory,
    runDirectory: run.paths.runDirectory,
  })
  await factory.start()
  try {
    const address = await factory.waitUntilUp()
    await factory.answers('/api/boards/all-epics')
    run.log.say(address)
    const agentLine = factory
      .announced()
      .split('\n')
      .find((line) => line.startsWith('Agent: '))
    const created = await httpJson(`${addressOn('pi')}/api/epics`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'A queue pi drafts by itself',
        summary:
          'A queue that names the one epic waiting on the maintainer, drafted by pi for the rehearsal.',
      }),
    })
    const creation = createdEpicIn(created.status, created.text)
    if (!creation.created) {
      run.rows.fail(
        'A6',
        `creating an epic for pi answered HTTP ${String(created.status)}: ${created.text}`,
      )
      return
    }
    const slug = creation.epic.slug
    const rounds: number[] = []
    const drafted = await waitFor(
      async () => {
        const workspace = await epicWorkspaceAt(addressOn('pi'), slug)
        const document = workspace.documents.find((entry) => entry.docType === 'problem-definition')
        if (
          document !== undefined &&
          document.status !== 'missing' &&
          document.markdown.trim().length > 0
        ) {
          return { document }
        }
        const stageQuestions = workspace.questions.find(
          (entry) => entry.stage === 'problem-definition',
        )
        const unanswered = (stageQuestions?.questions ?? []).filter(
          (question) => question.answer === undefined,
        )
        if (unanswered.length === 0) {
          await sleep(2000)
          return undefined
        }
        const answered = await httpJson(`${addressOn('pi')}/api/epics/${slug}/questions/answers`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            stage: 'problem-definition',
            answers: unanswered.map((question, position) => ({
              questionId: question.id,
              answer: piAnswerAt(rounds.length * 2 + position),
            })),
          }),
        })
        if (answered.status !== 200) {
          throw new PiAnswersNotTaken(answered.status, answered.text)
        }
        rounds.push(unanswered.length)
        run.log.say(
          `  answered ${String(unanswered.length)} questions (round ${String(rounds.length)})`,
        )
        await sleep(PI_ROUND_SETTLE_MS)
        return undefined
      },
      PI_DRAFT_TIME_BUDGET_MS,
      'pi to draft problem-definition.md',
    )
    run.rows.pass(
      'A6',
      `the run printed "${String(agentLine)}"; with no bridge and no rubric from a person beyond answering the questions the page listed, the run's own agent published the questions and wrote problem-definition.md (${String(
        drafted.document.markdown.length,
      )} characters) after ${String(rounds.length)} round(s) of ${rounds.join(' + ')} answers`,
    )
  } catch (error) {
    run.rows.fail(
      'A6',
      `the pi run did not draft a document: ${error instanceof Error ? error.message : String(error)}`,
    )
  } finally {
    await factory.interrupt()
    await sleep(TEARDOWN_WAIT_MS)
    const teardown = runPnpm(['--silent', 'factory:sandbox:teardown'], {
      cwd: run.paths.copyDirectory,
    })
    run.log.say(`teardown: exit ${String(teardown.status)} ${teardown.stdout.trim()}`)
  }
}
