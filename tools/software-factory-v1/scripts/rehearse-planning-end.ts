import type { Page } from 'playwright'
import { addressOn } from './rehearse-addresses'
import { openPage, reloadPage, textOf } from './rehearse-browser'
import type { RehearsalRun } from './rehearse-context'
import { EPIC_TITLE } from './rehearse-plan'
import { runCommand, sleep, waitFor } from './rehearse-processes'
import { epicWorkspaceAt } from './rehearse-workspace'

const DRAFT_EDITOR = '.ProseMirror'
const ANSWER_WAIT_TIME_BUDGET_MS = 30_000
const PLANNED_DELIVERABLES = 3
const ISSUES_TIME_BUDGET_MS = 90_000
/** The factory reads the tickets from GitHub again after 2 minutes. */
const GITHUB_TIME_BUDGET_MS = 150_000

/**
 * E16, E17 and G1: at task creation the agent opens the issues, planning complete replaces the document
 * with what to do next, and a shipped epic moves to the archive.
 * @riviere-role main
 */
export async function provePlanningEnd(
  page: Page,
  epicSlug: string,
  run: RehearsalRun,
): Promise<void> {
  run.log.say('\n=== E16: the agent opens one GitHub issue for each deliverable ===')
  const issueNumbers = await waitFor(
    async () => {
      const workspace = await epicWorkspaceAt(addressOn('main'), epicSlug)
      return workspace.epic.githubIssueNumbers.length === PLANNED_DELIVERABLES
        ? workspace.epic.githubIssueNumbers
        : undefined
    },
    ISSUES_TIME_BUDGET_MS,
    'the agent to open one issue for each deliverable',
  )
  await reloadPage(page, 1500)
  const ticketsText = await textOf(page)
  const issueReferences = issueNumbers.map((number) => `#${number}`).join(', ')
  const issuesOnThePage = issueNumbers.filter((number) => ticketsText.includes(`#${number}`))
  if (
    ticketsText.includes('GITHUB ISSUE TRACKER · CONNECTED') &&
    ticketsText.includes(
      'M1 · A row above the board names the epic that waits on the maintainer',
    ) &&
    issuesOnThePage.length === PLANNED_DELIVERABLES
  ) {
    run.rows.pass(
      'E16',
      `at task-creation the agent opened one issue for each deliverable of delivery.md (${issueReferences}), and the workspace listed each one under its milestone with the tracker reported as connected`,
    )
  } else {
    run.rows.fail('E16', `the task-creation step showed: ${ticketsText.replaceAll('\n', ' | ')}`)
  }

  run.log.say('\n=== E17: planning complete shows a summary ===')
  await page.getByRole('button', { name: 'APPROVE' }).click()
  await waitFor(
    async () => {
      const workspace = await epicWorkspaceAt(addressOn('main'), epicSlug)
      return workspace.epic.stage === 'planning-complete' ? true : undefined
    },
    ANSWER_WAIT_TIME_BUDGET_MS,
    'the epic to reach planning-complete',
  )
  await sleep(1500)
  const completionText = await textOf(page)
  const editorsAtCompletion = await page.locator(DRAFT_EDITOR).count()
  if (
    completionText.includes('Planning is complete') &&
    completionText.includes('Go to the tickets') &&
    !completionText.includes('Mark this epic as shipped') &&
    editorsAtCompletion === 0
  ) {
    run.rows.pass(
      'E17',
      'at planning-complete the document column was replaced by "Planning is complete" with the button "Go to the tickets". There was no button to ship an epic with open tickets and no editor',
    )
  } else {
    run.rows.fail('E17', `the completion step showed: ${completionText.replaceAll('\n', ' | ')}`)
  }

  run.log.say('\n=== G1: Shipped lists archived epics ===')
  for (const number of issueNumbers) {
    runCommand('gh', ['issue', 'close', String(number)], { cwd: run.paths.copyDirectory })
  }
  const shipButton = page.getByRole('button', { name: 'Mark this epic as shipped' })
  await waitFor(
    async () => {
      await reloadPage(page, 1500)
      return (await shipButton.count()) === 1 ? true : undefined
    },
    GITHUB_TIME_BUDGET_MS,
    'the button that ships an epic without open tickets',
  )
  await shipButton.click()
  const archiveState = await waitFor(
    async () => {
      const workspace = await epicWorkspaceAt(addressOn('main'), epicSlug)
      return workspace.epic.archiveState === 'shipped' ? workspace.epic.archiveState : undefined
    },
    ANSWER_WAIT_TIME_BUDGET_MS,
    'the epic to be shipped',
  )
  await openPage(page, addressOn('main'), '/shipped')
  const shippedText = await textOf(page)
  if (shippedText.includes(EPIC_TITLE) && shippedText.includes('SHIPPED · PRD.md')) {
    run.rows.pass(
      'G1',
      `after pressing "Mark this epic as shipped", /shipped listed "${EPIC_TITLE}" as EP-1 with "SHIPPED · PRD.md"`,
    )
  } else {
    run.rows.fail(
      'G1',
      `the epic was ${archiveState} and /shipped showed: ${shippedText.replaceAll('\n', ' | ')}`,
    )
  }
}
