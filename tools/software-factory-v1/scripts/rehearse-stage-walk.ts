import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import type { Page } from 'playwright'
import { addressOn } from './rehearse-addresses'
import type { AgentLog } from './rehearse-agent-events'
import { openPage, reloadPage, stageLabelText, textOf } from './rehearse-browser'
import type { RehearsalRun } from './rehearse-context'
import { EPIC_TITLE, STAGES, type WalkedStage } from './rehearse-plan'
import { runCommandWithDeadline, runWithDeadlinePnpm, sleep, waitFor } from './rehearse-processes'
import { questionsFor } from './rehearse-scripted-answers'
import { extrasOfCommentStage } from './rehearse-comment-rows'
import {
  extrasOfCollapses,
  extrasOfDeliveryPlan,
  extrasOfFirstStage,
  extrasOfPlanningBoard,
  extrasOfSyncControl,
} from './rehearse-draft-rows'
import { answerFileNamedIn, epicWorkspaceAt } from './rehearse-workspace'

const QUESTIONNAIRE_CARD = '.cad-read-crown-sheet'
const ANSWER_FIELDS = 'textarea[aria-label]'
const DRAFT_EDITOR = '.ProseMirror'
const ANSWER_WAIT_TIME_BUDGET_MS = 30_000
const SHELL_TIME_BUDGET_MS = 60_000
const PAGE_SETTLE_MS = 600
const STAGE_SETTLE_MS = 900
const APPROVE_SETTLE_MS = 1200
const OPENING_ROUND = 4
const FOLLOW_UP_ROUND = 2
const PLANNED_DELIVERABLES = 3
const ISSUES_TIME_BUDGET_MS = 90_000
const FOLLOW_UP_MARKER =
  'Write the 2 questions you still need answered before you can write the draft.'

/**
 * The questionnaire offered a different number of answer fields than the stage asks for, which means
 * the card the person answers is not the card this stage draws.
 * @riviere-role cli-error
 */
export class QuestionnaireOfferedOtherCount extends Error {
  constructor(stage: string, offered: number, expected: number, pageText: string) {
    super(
      `${stage}: the questionnaire offered ${String(offered)} answer fields, not ${String(expected)}. Page: ${pageText.replaceAll('\n', ' | ')}`,
    )
    this.name = 'QuestionnaireOfferedOtherCount'
  }
}

/**
 * The six stages a person walks: four questions answered, two follow-up questions answered, the draft
 * read and approved, with the rows that belong to each stage driven beside it.
 * @riviere-role main
 */
export async function walkEveryStage(
  page: Page,
  epicSlug: string,
  agentLog: AgentLog,
  run: RehearsalRun,
): Promise<void> {
  run.log.say('\n=== the walk: six stages of questions, answers, a draft and APPROVE ===')
  for (const [position, stage] of STAGES.entries()) {
    await walkOneStage(page, epicSlug, agentLog, stage, position + 1, run)
  }
}

async function walkOneStage(
  page: Page,
  epicSlug: string,
  agentLog: AgentLog,
  stage: WalkedStage,
  stageOrdinal: number,
  run: RehearsalRun,
): Promise<void> {
  run.log.say(`\n--- ${stage} ---`)
  await answerTheOpeningRound(page, epicSlug, agentLog, stage, run)
  await answerTheFollowUpRound(page, epicSlug, agentLog, stage, run)
  await proveTheDraftIsOnThePage(page, epicSlug, stage, run)
  await stageExtras(stage, page, epicSlug, agentLog, stageOrdinal, run)
  await approveTheStage(page, epicSlug, stage, run)
}

async function answerTheOpeningRound(
  page: Page,
  epicSlug: string,
  agentLog: AgentLog,
  stage: WalkedStage,
  run: RehearsalRun,
): Promise<void> {
  if (stage === STAGES[0]) {
    run.log.say('  the opening round of problem-definition was handed in by B3 already')
    writeFileSync(run.paths.agentPauseFile, 'hold the prompt the person is about to earn')
  } else {
    await agentLog.prompt()
    await agentLog.answered()
    await agentLog.handedIn()
    run.log.say('  the agent answered the opening round')
  }
  await openPage(page, addressOn('main'), `/epics/${epicSlug}`)
  await sleep(PAGE_SETTLE_MS)
  await answerQuestionnaire(page, OPENING_ROUND, stage, epicSlug, 'E2', run)
  if (stage === STAGES[0]) {
    await shellBridgeProof(agentLog, run)
    return
  }
  await agentLog.prompt()
  await agentLog.answered()
  await agentLog.handedIn()
  run.log.say('  the agent answered the follow-up round')
}

async function answerTheFollowUpRound(
  page: Page,
  epicSlug: string,
  agentLog: AgentLog,
  stage: WalkedStage,
  run: RehearsalRun,
): Promise<void> {
  const carriesTheRefusalProof = stage === STAGES[2]
  if (carriesTheRefusalProof) {
    writeFileSync(run.paths.agentPauseFile, 'hold the draft prompt')
  }
  await openPage(page, addressOn('main'), `/epics/${epicSlug}`)
  await sleep(PAGE_SETTLE_MS)
  await answerQuestionnaire(page, FOLLOW_UP_ROUND, stage, epicSlug, 'E3', run)
  if (carriesTheRefusalProof) {
    await refusedAnswerProof(agentLog, run)
  } else {
    await agentLog.prompt()
    await agentLog.answered()
    await agentLog.handedIn()
  }
  run.log.say(`  the agent handed in the ${stage} draft`)
}

async function proveTheDraftIsOnThePage(
  page: Page,
  epicSlug: string,
  stage: WalkedStage,
  run: RehearsalRun,
): Promise<void> {
  await openPage(page, addressOn('main'), `/epics/${epicSlug}`)
  await sleep(STAGE_SETTLE_MS)
  if ((await page.locator(DRAFT_EDITOR).count()) > 0) {
    return
  }
  run.rows.fail(
    'E4',
    `after the ${stage} draft the page held no editable document: ${(await textOf(page)).replaceAll('\n', ' | ')}`,
  )
}

async function approveTheStage(
  page: Page,
  epicSlug: string,
  stage: WalkedStage,
  run: RehearsalRun,
): Promise<void> {
  await openPage(page, addressOn('main'), `/epics/${epicSlug}`)
  await sleep(STAGE_SETTLE_MS)
  const beforeApprove = stageLabelText(await textOf(page))
  await page.getByRole('button', { name: 'APPROVE' }).click()
  const expected = STAGES[STAGES.indexOf(stage) + 1] ?? 'task-creation'
  const advanced = await waitFor(
    async () => {
      const workspace = await epicWorkspaceAt(addressOn('main'), epicSlug)
      return workspace.epic.stage === expected ? workspace.epic.stage : undefined
    },
    ANSWER_WAIT_TIME_BUDGET_MS,
    `the epic to advance past ${stage}`,
  )
  await sleep(APPROVE_SETTLE_MS)
  const afterApprove = stageLabelText(await textOf(page))
  if ((afterApprove?.ordinal ?? 0) > (beforeApprove?.ordinal ?? 0)) {
    run.rows.pass(
      'E5',
      `pressing APPROVE at stage ${String(beforeApprove?.ordinal)} carried the epic to ${advanced} and the page's stage bar moved to "STAGE ${String(afterApprove?.ordinal)} OF 8 · ${String(afterApprove?.label)}"`,
    )
  }
}

async function answerQuestionnaire(
  page: Page,
  expectedCount: number,
  stage: WalkedStage,
  epicSlug: string,
  rowId: 'E2' | 'E3',
  run: RehearsalRun,
): Promise<void> {
  const card = page.locator(QUESTIONNAIRE_CARD)
  await card.first().waitFor({ state: 'visible', timeout: ANSWER_WAIT_TIME_BUDGET_MS })
  const fields = page.locator(ANSWER_FIELDS)
  const fieldCount = await fields.count()
  if (fieldCount !== expectedCount) {
    throw new QuestionnaireOfferedOtherCount(stage, fieldCount, expectedCount, await textOf(page))
  }
  for (const index of [...Array<number>(fieldCount).keys()]) {
    await fields
      .nth(index)
      .fill(
        `The maintainer's answer ${String(index + 1)} for ${stage}: the round it waits on is read from the questions already answered.`,
      )
  }
  await page.getByRole('button', { name: 'Send the answers' }).click()
  const wanted = expectedCount === OPENING_ROUND ? OPENING_ROUND : OPENING_ROUND + FOLLOW_UP_ROUND
  const sentAnswers = await waitFor(
    async () => {
      const workspace = await epicWorkspaceAt(addressOn('main'), epicSlug)
      const stageQuestions = workspace.questions.find((entry) => entry.stage === stage)
      const answered = (stageQuestions?.questions ?? []).filter(
        (question) => question.answer !== undefined,
      )
      return answered.length >= wanted ? answered.length : undefined
    },
    ANSWER_WAIT_TIME_BUDGET_MS,
    `${stage}'s answers to be written into the epic`,
  )
  const sendButtonGone = await waitFor(
    async () =>
      (await page.getByRole('button', { name: 'Send the answers' }).count()) === 0
        ? true
        : undefined,
    ANSWER_WAIT_TIME_BUDGET_MS,
    'the answered card to leave the page',
  )
  const alreadyRecorded = run.rows.has(rowId)
  if (!alreadyRecorded && sendButtonGone) {
    run.rows.pass(
      rowId,
      `typing ${String(expectedCount)} answers into the ${stage} card and pressing "Send the answers" wrote all ${String(sentAnswers)} of them into the epic (an independent GET of the epic held them), and the card left the page`,
    )
  }
  if (!alreadyRecorded && !sendButtonGone) {
    run.rows.fail(
      rowId,
      `after sending, the epic held ${String(sentAnswers)} answers and the send button was gone: ${String(sendButtonGone)}`,
    )
  }
  await sleep(PAGE_SETTLE_MS)
}

async function stageExtras(
  stage: WalkedStage,
  page: Page,
  epicSlug: string,
  agentLog: AgentLog,
  ordinal: number,
  run: RehearsalRun,
): Promise<void> {
  if (stage === STAGES[0]) {
    await extrasOfFirstStage(page, epicSlug, run)
  }
  if (stage === STAGES[1]) {
    await extrasOfCommentStage(page, epicSlug, agentLog, run)
  }
  if (stage === STAGES[2]) {
    await extrasOfSyncControl(page, epicSlug, run)
  }
  if (stage === STAGES[5]) {
    await extrasOfDeliveryPlan(page, run)
  }
  if (ordinal === 1) {
    await extrasOfCollapses(page, run)
    await extrasOfPlanningBoard(page, epicSlug, ordinal, run)
  }
}

/**
 * B6: the same two moves a person makes with the bridge, run from a shell in another directory with the
 * planning directory in a variable instead of a flag.
 * @riviere-role main
 */
async function shellBridgeProof(agentLog: AgentLog, run: RehearsalRun): Promise<void> {
  run.log.say('  B6: the same two moves, run from a shell in another directory')
  const held = await agentLog.holding()
  const target = held.answerFile
  const shell = `cd /tmp && FACTORY_ARTIFACTS_DIR='${run.paths.mainArtifacts}' pnpm --silent --dir '${run.paths.copyDirectory}' agent-connect`
  const printed = await runCommandWithDeadline(run.paths.runDirectory, 'sh', ['-c', shell], {
    cwd: '/tmp',
    timeoutMs: SHELL_TIME_BUDGET_MS,
  })
  const printedLines = printed.stdout.split('\n').filter((line) => line.trim().length > 0)
  writeFileSync(target, JSON.stringify({ questions: questionsFor(STAGES[0], 2) }))
  const handedIn = await runCommandWithDeadline(run.paths.runDirectory, 'sh', ['-c', shell], {
    cwd: '/tmp',
    timeoutMs: SHELL_TIME_BUDGET_MS,
  })
  const answerTaken = !existsSync(target)
  rmSync(run.paths.agentPauseFile, { force: true })
  const askedFollowUp = printedLines.some((line) => line.includes(FOLLOW_UP_MARKER))
  const printedAnswerFile = answerFileNamedIn(printed.stdout)
  if (
    printed.status === 0 &&
    askedFollowUp &&
    printedAnswerFile === target &&
    handedIn.status === 0 &&
    handedIn.stdout.trim().length === 0 &&
    answerTaken
  ) {
    run.rows.pass(
      'B6',
      `the same two moves ran from \`sh -c\` in /tmp with FACTORY_ARTIFACTS_DIR instead of the repository and its flag: the first printed "Write the 2 questions you still need answered before you can write the draft." and "Answer file: ${target}", the second took the answer (the file was gone), printed nothing and exited 0`,
    )
    return
  }
  run.rows.fail(
    'B6',
    `printed exit ${String(printed.status)} / lines ${printedLines.slice(0, 3).join(' | ')} / answer file ${String(printedAnswerFile)}; hand-in exit ${String(handedIn.status)} stdout ${JSON.stringify(handedIn.stdout)}; answer taken ${String(answerTaken)}`,
  )
}

/**
 * B4: an answer in a shape the bridge refuses is refused with one sentence, and the file stays for the
 * agent to rewrite.
 * @riviere-role main
 */
async function refusedAnswerProof(agentLog: AgentLog, run: RehearsalRun): Promise<void> {
  run.log.say('  B4: an answer the bridge refuses')
  const held = await agentLog.holding()
  const target = held.answerFile
  writeFileSync(target, JSON.stringify({ draft: '# A draft in the wrong shape\n' }))
  const refused = await runWithDeadlinePnpm(
    run.paths.runDirectory,
    ['--silent', 'agent-connect', '--artifacts-dir', run.paths.mainArtifacts],
    { timeoutMs: SHELL_TIME_BUDGET_MS, cwd: run.paths.copyDirectory },
  )
  const lines = refused.stdout.split('\n').filter((line) => line.trim().length > 0)
  const kept = existsSync(target) && readFileSync(target, 'utf8').includes('wrong shape')
  if (refused.status === 1 && lines.length === 1 && kept) {
    run.rows.pass(
      'B4',
      `handing in a draft as JSON made \`pnpm --silent agent-connect\` exit 1 and print one line, "${String(lines[0])}", and the answer file it refused was still there to rewrite`,
    )
  } else {
    run.rows.fail(
      'B4',
      `the refusal exited ${String(refused.status)} with ${String(lines.length)} line(s): ${lines.join(' | ')}; answer kept ${String(kept)}`,
    )
  }
  rmSync(run.paths.agentPauseFile, { force: true })
  await agentLog.answered()
  await agentLog.handedIn()
}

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
    completionText.includes('WHAT YOU CAN DO NEXT') &&
    completionText.includes('Look at the milestone tickets.') &&
    editorsAtCompletion === 0
  ) {
    run.rows.pass(
      'E17',
      'at planning-complete the document column was replaced by "Planning is complete", "Nothing else is needed from you." and "WHAT YOU CAN DO NEXT", and no editor was on the page',
    )
  } else {
    run.rows.fail('E17', `the completion step showed: ${completionText.replaceAll('\n', ' | ')}`)
  }

  run.log.say('\n=== G1: Shipped lists archived epics ===')
  await page.getByRole('button', { name: 'Mark as shipped' }).click()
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
      `after pressing "Mark as shipped", /shipped listed "${EPIC_TITLE}" as EP-1 with "SHIPPED · PRD.md"`,
    )
  } else {
    run.rows.fail(
      'G1',
      `the epic was ${archiveState} and /shipped showed: ${shippedText.replaceAll('\n', ' | ')}`,
    )
  }
}
