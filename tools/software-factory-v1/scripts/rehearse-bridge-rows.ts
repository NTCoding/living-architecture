import { existsSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { Page } from 'playwright'
import { addressOn } from './rehearse-addresses'
import { AgentLog } from './rehearse-agent-events'
import { agentPillOf, reloadPage, textOf } from './rehearse-browser'
import type { RehearsalRun } from './rehearse-context'
import { EPIC_SUMMARY, EPIC_TITLE } from './rehearse-plan'
import {
  ProcessExitWatch,
  runPnpm,
  sleep,
  spawnPnpm,
  waitFor,
  type ProcessExit,
} from './rehearse-processes'
import type { ScriptedAgentProcess } from './rehearse-scripted-agent-process'
import { answerFileNamedIn, epicWorkspaceAt, firstLineOf } from './rehearse-workspace'

const LAUNCH_PAUSE_MS = 1200
const BRIDGE_PRINT_TIME_BUDGET_MS = 30_000
const QUIET_LISTEN_TIME_BUDGET_MS = 5000
const LAST_SEEN = /last seen (\d{2}:\d{2}:\d{2})/u
const PROBLEM_DEFINITION_OPENING =
  'You are the planning agent for one epic, and the epic has reached problem-definition.'
const OPENING_INSTRUCTION = 'Write the 4 questions this stage opens on, for this epic.'
const ANSWER_FILE_PREFIX = '.agent-answer'
const OPENING_QUESTION_NUMBERS = [1, 2, 3, 4]

/**
 * The epic the page created, as the folder it was created in.
 * @riviere-role external-client-model
 */
interface CreatedEpicDirectory {
  readonly epicSlug: string
  readonly epicDirectory: string
}

/**
 * A bridge started while nothing waits, kept alive so a row can prove it said nothing too early and
 * then printed the prompt the moment an epic landed.
 * @riviere-role external-client-service
 */
class WaitingBridgeProbe {
  readonly #printed = { stdout: '' }
  readonly #exit: ProcessExitWatch

  constructor(run: RehearsalRun) {
    const child = spawnPnpm(
      ['--silent', 'agent-connect', '--artifacts-dir', run.paths.mainArtifacts],
      { cwd: run.paths.copyDirectory, stdio: ['ignore', 'pipe', 'pipe'] },
    )
    this.#exit = new ProcessExitWatch(child)
    child.stdout?.setEncoding('utf8')
    child.stdout?.on('data', (chunk: string) => {
      this.#printed.stdout += chunk
    })
  }

  async waitedInSilence(): Promise<boolean> {
    await sleep(QUIET_LISTEN_TIME_BUDGET_MS)
    return this.#printed.stdout.length === 0 && this.#exit.soFar() === undefined
  }

  printed(): string {
    return this.#printed.stdout
  }

  exitSoFar(): ProcessExit | undefined {
    return this.#exit.soFar()
  }

  async printedBeforeEnding(): Promise<string> {
    return waitFor(
      () => (this.#exit.soFar() === undefined ? undefined : this.#printed.stdout),
      BRIDGE_PRINT_TIME_BUDGET_MS,
      'the waiting bridge to print',
    )
  }
}

/**
 * B1, B2, B3, B7 and C2: the bridge waits in silence, an epic created in the page wakes it, its prompt
 * is the one that stage asks for, the answer it takes ends it, and the pill records that it looked.
 * @riviere-role main
 */
export async function proveBridgeAndCreation(
  page: Page,
  pillBefore: string | undefined,
  run: RehearsalRun,
  agent: ScriptedAgentProcess,
): Promise<{ readonly epicSlug: string; readonly agentLog: AgentLog }> {
  run.log.say('\n=== B1: the bridge waits silently, then prints the prompt when the epic lands ===')
  const probe = new WaitingBridgeProbe(run)
  const quiet = await probe.waitedInSilence()
  run.log.say(
    `after 5 s with no epic: still running ${String(probe.exitSoFar() === undefined)}, stdout ${String(probe.printed().length)} bytes`,
  )

  run.log.say('\n=== C2: New Epic in the browser ===')
  const created = await createTheEpicThroughThePage(page, run)
  await proveTheBridgePrintedThePrompt(probe, created, quiet, run)
  await proveTheAnswerWasTaken(probe, created, run)

  agent.start()
  const agentLog = new AgentLog(run.paths.eventsFile)
  await proveTheAgentPill(page, pillBefore, run)
  return { epicSlug: created.epicSlug, agentLog }
}

async function createTheEpicThroughThePage(
  page: Page,
  run: RehearsalRun,
): Promise<CreatedEpicDirectory> {
  await page.getByRole('button', { name: '+ New Epic' }).click()
  await page.locator('#new-epic-title').fill(EPIC_TITLE)
  await page.locator('#new-epic-summary').fill(EPIC_SUMMARY)
  await page.getByRole('button', { name: 'Create Epic' }).click()
  await page.waitForURL(/\/epics\/[^/?]+/u, { timeout: 30_000 })
  await sleep(LAUNCH_PAUSE_MS)
  const createdPath = new URL(page.url()).pathname
  const epicSlug = decodeURIComponent(createdPath.replace('/epics/', ''))
  const epicDirectory = path.join(run.paths.mainArtifacts, epicSlug)
  const createdWorkspace = await epicWorkspaceAt(addressOn('main'), epicSlug)
  const createdText = await textOf(page)
  const markerHeld = existsSync(path.join(epicDirectory, 'marker.yml'))
  if (
    createdPath === `/epics/${epicSlug}` &&
    createdWorkspace.epic.title === EPIC_TITLE &&
    markerHeld &&
    createdText.includes(EPIC_TITLE)
  ) {
    run.rows.pass(
      'C2',
      `clicking "+ New Epic", filling the two fields and pressing "Create Epic" opened ${createdPath}, whose workspace names "${EPIC_TITLE}", and the folder ${path.join('planning', epicSlug)} holds marker.yml`,
    )
  } else {
    run.rows.fail(
      'C2',
      `after Create Epic the page was at ${createdPath}, the workspace title was ${JSON.stringify(createdWorkspace.epic.title)}, marker.yml present: ${String(markerHeld)}`,
    )
  }
  return { epicSlug, epicDirectory }
}

async function proveTheBridgePrintedThePrompt(
  probe: WaitingBridgeProbe,
  created: CreatedEpicDirectory,
  quiet: boolean,
  run: RehearsalRun,
): Promise<void> {
  const prompted = await probe.printedBeforeEnding()
  const answerFile = answerFileNamedIn(prompted)
  const firstPromptLine = firstLineOf(prompted)
  if (
    quiet &&
    firstPromptLine.includes(PROBLEM_DEFINITION_OPENING) &&
    prompted.includes(OPENING_INSTRUCTION) &&
    answerFile?.startsWith(path.join(created.epicDirectory, ANSWER_FILE_PREFIX)) === true
  ) {
    run.rows.pass(
      'B1',
      'the same process printed nothing for the 5 s before the epic existed (0 bytes on stdout, still running) and said nothing else while it waited',
    )
    run.rows.pass(
      'B2',
      `once the epic landed the waiting process printed "${firstPromptLine}" and the 4-question instruction, then "Answer file: ${answerFile}" and ended with exit ${String(probe.exitSoFar()?.exitCode)}`,
    )
    return
  }
  run.rows.fail('B1', `silent for 5 s: ${String(quiet)}, first prompt line: ${firstPromptLine}`)
  run.rows.fail('B2', `the waiting bridge printed: ${prompted}`)
}

async function proveTheAnswerWasTaken(
  probe: WaitingBridgeProbe,
  created: CreatedEpicDirectory,
  run: RehearsalRun,
): Promise<void> {
  run.log.say('\n=== B3: the bridge takes an answer and ends by itself ===')
  const openingAnswerFile =
    answerFileNamedIn(probe.printed()) ?? path.join(created.epicDirectory, '.agent-answer.json')
  writeFileSync(
    openingAnswerFile,
    JSON.stringify({
      questions: OPENING_QUESTION_NUMBERS.map((number) => ({
        id: `problem-definition-open-${String(number)}`,
        question: `What does the person who runs this need number ${String(number)} to settle about problem-definition?`,
        why: 'Names one thing the problem-definition document has to decide.',
      })),
    }),
  )
  const handedIn = runPnpm(
    ['--silent', 'agent-connect', '--artifacts-dir', run.paths.mainArtifacts],
    {
      cwd: run.paths.copyDirectory,
    },
  )
  const workspace = await epicWorkspaceAt(addressOn('main'), created.epicSlug)
  const problemQuestions = workspace.questions.find((entry) => entry.stage === 'problem-definition')
  const answerTaken = !existsSync(openingAnswerFile)
  if (
    handedIn.status === 0 &&
    handedIn.stdout.trim().length === 0 &&
    answerTaken &&
    problemQuestions?.questions.length === OPENING_QUESTION_NUMBERS.length
  ) {
    run.rows.pass(
      'B3',
      `running the command a second time with ${path.basename(openingAnswerFile)} written took the answer (the file was removed), printed nothing and exited 0 by itself, and GET /api/epics/${created.epicSlug} then listed 4 questions for problem-definition`,
    )
    return
  }
  run.rows.fail(
    'B3',
    `exit ${String(handedIn.status)}, stdout ${JSON.stringify(handedIn.stdout)}, answer file removed ${String(answerTaken)}, questions published ${String(problemQuestions?.questions.length ?? 0)}`,
  )
}

async function proveTheAgentPill(
  page: Page,
  pillBefore: string | undefined,
  run: RehearsalRun,
): Promise<void> {
  run.log.say('\n=== B7: the agent pill ===')
  await reloadPage(page)
  const pillAfterLook = await agentPillOf(page)
  const lastSeen = pillAfterLook === undefined ? undefined : LAST_SEEN.exec(pillAfterLook)
  if (pillBefore === 'AGENT: not seen yet' && lastSeen !== null && lastSeen !== undefined) {
    run.rows.pass(
      'B7',
      `before any bridge looked the pill read "AGENT: not seen yet", and after one looked it read "AGENT: last seen ${String(lastSeen[1])}"`,
    )
    return
  }
  run.rows.fail('B7', `before: ${String(pillBefore)}, after: ${String(pillAfterLook)}`)
}
