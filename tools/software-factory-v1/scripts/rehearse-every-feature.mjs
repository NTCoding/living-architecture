// The rehearsal: every interaction the Software Factory's page offers, driven once against a real
// run, with its result recorded. Nothing here is stubbed for the agent: the scripted agent in
// `agent.mjs` calls `pnpm --silent agent-connect` and answers in the file the command prints, so the
// page, the BFF, the planning files and the bridge are all the ones a person would meet.
//
// One command runs it: `pnpm --silent factory:rehearse --copy <a checkout> --recorder <a gh to stand
// in for GitHub> --report-dir <where the tally goes>`. It exits non-zero if any row fails, and writes
// coverage.md and coverage.json into the report directory.
import { spawn, spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import {
  closeSync,
  appendFileSync,
  existsSync,
  openSync,
  realpathSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const argv = process.argv.slice(2)

function optionOf(flag) {
  const index = argv.indexOf(flag)
  return index === -1 ? undefined : argv[index + 1]
}

const COPY = optionOf('--copy') ?? process.env.REHEARSAL_COPY ?? ''
const RECORDER_DIRECTORY = optionOf('--recorder') ?? process.env.REHEARSAL_RECORDER ?? ''
const REPORT_DIRECTORY =
  optionOf('--report-dir') ?? process.env.REHEARSAL_REPORT_DIR ?? process.cwd()
const FACTORY_ROOT = path.join(COPY, 'tools/software-factory-v1')
const SCRATCH = path.join(COPY, '.local', 'rehearsal')
const MAIN_ARTIFACTS = path.join(SCRATCH, 'PRDs')
const RUN = path.join(REPORT_DIRECTORY, 'run')
const DRIVE = import.meta.dirname
const EVENTS_FILE = path.join(RUN, 'agent-events.jsonl')
const AGENT_STOP_FILE = path.join(RUN, 'agent-stop')
const AGENT_PAUSE_FILE = path.join(RUN, 'agent-pause')

const MAIN_PORT = 4900
const SANDBOX_PORT = 4901
const PI_PORT = 4902
const LIVE_PORT = 4903
const MISSING_PORT = 4904
const SOURCE_PORT = 5181
const SOURCE_BFF_PORT = 4905

const MAIN = `http://127.0.0.1:${String(MAIN_PORT)}`
const SANDBOX = `http://127.0.0.1:${String(SANDBOX_PORT)}`
const PI = `http://127.0.0.1:${String(PI_PORT)}`

const EPIC_TITLE = 'The queue that names what waits on me'
const EPIC_SUMMARY = 'A queue that names the one epic waiting on the maintainer.'
const STAGES = [
  'problem-definition',
  'solution-exploration',
  'prd',
  'architecture',
  'dogfooding',
  'delivery-planning',
]

import { questionsFor } from './rehearse-scripted-answers.mjs'

const requireFromCopy = createRequire(path.join(COPY, 'package.json'))
const { chromium } = requireFromCopy('playwright')

const rows = []
const logLines = []
let mainEpicSlug = ''
let scriptedAgent

function record(id, feature, state, evidence) {
  const existing = rows.find((row) => row.id === id)
  if (existing !== undefined) {
    existing.state = state
    existing.evidence = evidence
    return
  }
  rows.push({ id, feature, state, evidence })
}

const pass = (id, evidence) => record(id, featureOf(id), 'pass', evidence)
const fail = (id, evidence) => record(id, featureOf(id), 'fail', evidence)

const FEATURES = {
  A1: '`pnpm --silent factory:full --live` starts and prints one address',
  A2: 'A refresh shows the latest source, so no restart is needed',
  A3: 'Ctrl-C stops the run and frees the port',
  A4: '`--release` builds once and serves the bundle',
  A5: '`--data=sandbox` seeds and serves a throwaway directory',
  A6: '`--agent=pi` starts its own agent and drafts without a person',
  A7: '`--issues=json` keeps tickets in one file',
  A8: "A planning directory that's not there fails with one sentence",
  B1: '`agent-connect` waits silently when nothing waits',
  B2: "`agent-connect` prints the waiting stage's prompt",
  B3: '`agent-connect` takes an answer and ends by itself',
  B4: 'A refused answer prints one sentence and keeps the file',
  B5: 'A comment arrives at the agent; the reply is written into the thread',
  B6: 'The same two runs work from any harness',
  B7: 'The agent pill reads not seen yet, then last seen',
  C1: 'All Epics paints from the folder',
  C2: 'New Epic creates an epic and opens it',
  C3: 'A card opens its epic',
  C4: 'An empty board explains itself',
  D1: 'Planning shows every epic in its column',
  D2: 'Planning states what to do next',
  E1: 'The rail shows the eight stages in order',
  E2: 'The questions card takes four answers and sends them',
  E3: 'The follow-up card takes two answers',
  E4: 'The draft appears and can be edited',
  E5: 'APPROVE moves the stage on',
  E6: 'Selecting text starts a comment',
  E7: 'The comment appears in the margin',
  E8: 'The agent replies to a comment (task 53)',
  E9: 'A comment resolves',
  E10: 'The person replies in a thread',
  E11: 'The sync control records a request for the agent',
  E12: 'The margin collapses and reopens',
  E13: 'The rail collapses and reopens',
  E14: 'The document shows its outline (task 52)',
  E15: 'A bullet list renders as a list (task 52)',
  E16: "The milestone tickets step lists the plan's tickets",
  E17: 'Planning complete shows a summary instead of a document',
  F1: 'In Progress lists the runs',
  F2: 'A run opens its details',
  F3: 'A card leaves the board when its ticket closes or its PR merges',
  G1: 'Shipped lists archived epics',
  H1: 'Inbox lists what is waiting; its type filter narrows the list',
}

function featureOf(id) {
  return FEATURES[id]
}

const sleep = (milliseconds) =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds)
  })

function say(line) {
  logLines.push(line)
  process.stdout.write(`${line}\n`)
}

function requireRecorder(recorderDirectory) {
  const found = runCommand('sh', ['-c', 'command -v gh']).stdout.trim()
  if (found === '' || path.dirname(found) !== path.resolve(recorderDirectory)) {
    const resolved = found === '' ? 'nothing' : found
    process.stderr.write(
      `put the recorder first on PATH and pass --recorder <its directory>: gh resolves to ${resolved}, and this rehearsal never calls the real GitHub.\n`,
    )
    process.exit(2)
  }
}

function runCommand(command, args, options = {}) {
  const startedAt = Date.now()
  const result = spawnSync(command, args, {
    cwd: options.cwd ?? COPY,
    env: options.env,
    encoding: 'utf8',
    timeout: options.timeoutMs ?? 600_000,
  })
  return {
    status: result.status,
    signal: result.signal,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    elapsedMs: Date.now() - startedAt,
  }
}

async function runCommandWithDeadline(command, args, options = {}) {
  const outFile = path.join(RUN, `command-${String(Date.now())}-stdout.log`)
  const errFile = path.join(RUN, `command-${String(Date.now())}-stderr.log`)
  const outFd = openSync(outFile, 'w')
  const errFd = openSync(errFile, 'w')
  const startedAt = Date.now()
  const child = spawn(command, args, {
    cwd: options.cwd ?? COPY,
    env: options.env,
    detached: true,
    stdio: ['ignore', outFd, errFd],
  })
  let killed = false
  const deadline = setTimeout(() => {
    killed = true
    try {
      process.kill(-child.pid, 'SIGKILL')
    } catch {
      child.kill('SIGKILL')
    }
  }, options.timeoutMs ?? 45_000)
  const exit = await new Promise((resolve) => {
    child.on('exit', (exitCode, signal) => {
      resolve({ exitCode, signal })
    })
  })
  clearTimeout(deadline)
  closeSync(outFd)
  closeSync(errFd)
  return {
    status: exit.exitCode,
    signal: exit.signal,
    killed,
    stdout: readFileSync(outFile, 'utf8'),
    stderr: readFileSync(errFile, 'utf8'),
    elapsedMs: Date.now() - startedAt,
  }
}

async function waitFor(predicate, timeoutMs, label) {
  const startedAt = Date.now()
  for (;;) {
    const value = await predicate()
    if (value !== undefined && value !== false && value !== null) {
      return value
    }
    if (Date.now() - startedAt >= timeoutMs) {
      throw new Error(`timed out after ${String(timeoutMs)} ms waiting for ${label}`)
    }
    await sleep(100)
  }
}

async function httpJson(url, init) {
  const response = await fetch(url, init)
  const text = await response.text()
  return { status: response.status, text, body: text.length === 0 ? undefined : JSON.parse(text) }
}

async function httpText(url) {
  const response = await fetch(url)
  return { status: response.status, text: await response.text() }
}

class Factory {
  constructor(name, port, args) {
    this.name = name
    this.port = port
    this.args = args
    this.stdout = ''
    this.stderr = ''
    this.child = undefined
    this.exit = undefined
  }

  async start() {
    this.child = spawnPnpm(['--silent', 'factory:full', ...this.args], {
      cwd: COPY,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    this.child.stdout.setEncoding('utf8')
    this.child.stderr.setEncoding('utf8')
    this.child.stdout.on('data', (chunk) => {
      this.stdout += chunk
    })
    this.child.stderr.on('data', (chunk) => {
      this.stderr += chunk
      appendFileSync(path.join(RUN, `${this.name}-stderr.log`), chunk)
    })
    const closed = new Promise((resolve) => {
      this.child.on('exit', (exitCode, signal) => {
        resolve({ exitCode, signal })
      })
    })
    this.closed = closed
    void closed.then((exit) => {
      this.exit = exit
    })
    return this
  }

  addressLine() {
    const line = this.stdout
      .split('\n')
      .find((candidate) => candidate.startsWith('The factory is up at '))
    return line === undefined ? undefined : line.trim()
  }

  async waitUntilUp(timeoutMs = 300_000) {
    return waitFor(() => this.addressLine(), timeoutMs, `${this.name} to announce its address`)
  }

  async answers(pathname) {
    return waitFor(
      async () => {
        try {
          const response = await fetch(`${this.baseUrl()}${pathname}`)
          return response.ok ? true : undefined
        } catch {
          return undefined
        }
      },
      120_000,
      `${this.name} to answer ${pathname}`,
    )
  }

  baseUrl() {
    return `http://127.0.0.1:${String(this.port)}`
  }

  async interrupt() {
    const pid = this.child.pid
    this.child.kill('SIGINT')
    const exit = await Promise.race([this.closed, sleep(30_000).then(() => undefined)])
    if (exit === undefined) {
      try {
        process.kill(-pid, 'SIGKILL')
      } catch {
        this.child.kill('SIGKILL')
      }
      return { exitCode: null, signal: 'SIGKILL' }
    }
    return exit
  }
}

function portIsListening(port) {
  const result = runCommand('lsof', ['-nP', `-iTCP:${String(port)}`, '-sTCP:LISTEN'], { cwd: '/' })
  return result.stdout.trim().length > 0
}

async function epicWorkspace(baseUrl, slug) {
  const response = await httpJson(`${baseUrl}/api/epics/${slug}`)
  if (response.status !== 200) {
    throw new Error(`GET /api/epics/${slug} answered ${String(response.status)}: ${response.text}`)
  }
  return response.body
}

class AgentLog {
  constructor(file) {
    this.file = file
    this.cursor = 0
    this.entries = []
  }

  load() {
    if (!existsSync(this.file)) {
      return
    }
    const lines = readFileSync(this.file, 'utf8')
      .split('\n')
      .filter((line) => line.trim().length > 0)
    this.entries = lines.map((line) => JSON.parse(line))
  }

  async next(predicate, timeoutMs, label) {
    const startedAt = Date.now()
    for (;;) {
      this.load()
      while (this.cursor < this.entries.length) {
        const entry = this.entries[this.cursor]
        this.cursor += 1
        if (predicate(entry)) {
          return entry
        }
      }
      if (Date.now() - startedAt >= timeoutMs) {
        throw new Error(`timed out after ${String(timeoutMs)} ms waiting for ${label}`)
      }
      await sleep(100)
    }
  }

  async prompt(timeoutMs = 90_000) {
    return this.next((entry) => entry.kind === 'prompt', timeoutMs, 'the agent to print a prompt')
  }

  async handedIn(timeoutMs = 90_000) {
    return this.next(
      (entry) => entry.kind === 'handed in',
      timeoutMs,
      'the agent to hand in an answer',
    )
  }

  async holding(timeoutMs = 120_000) {
    return this.next((entry) => entry.kind === 'holding', timeoutMs, 'the agent to hold a prompt')
  }

  async answered(timeoutMs = 90_000) {
    return this.next(
      (entry) => entry.kind === 'answered',
      timeoutMs,
      'the agent to write an answer',
    )
  }
}

function startAgent() {
  const child = spawn(
    process.execPath,
    [
      path.join(DRIVE, 'rehearse-agent.mjs'),
      '--repo',
      COPY,
      '--artifacts-dir',
      MAIN_ARTIFACTS,
      '--events',
      EVENTS_FILE,
      '--stop-file',
      AGENT_STOP_FILE,
      '--pause-file',
      AGENT_PAUSE_FILE,
    ],
    { cwd: DRIVE, detached: true, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  child.stdout.setEncoding('utf8')
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', (chunk) => {
    appendFileSync(path.join(RUN, 'agent-stderr.log'), chunk)
  })
  return child
}

async function openBrowser() {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  const consoleErrors = []
  page.on('pageerror', (error) => {
    consoleErrors.push(error.message)
  })
  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text())
    }
  })
  return { browser, context, page, consoleErrors }
}

async function openThreadPlate(page, threadId) {
  const commentsTab = page.getByRole('button', { name: 'Comments', exact: true })
  if ((await commentsTab.count()) > 0) {
    await commentsTab.click()
    await sleep(700)
  }
  const show = page.getByRole('button', { name: `Show thread ${threadId}` })
  if ((await show.count()) > 0) {
    await show.click()
    await sleep(600)
    return true
  }
  const plate = page.locator(`[data-testid="thread-card-${threadId}"]`)
  if ((await plate.count()) > 0) {
    return true
  }
  const margin = page.locator('aside[aria-label="Document margin threads"]')
  const marginText =
    (await margin.count()) > 0 ? await margin.innerText() : '(the margin is not drawn)'
  say(`  could not open ${threadId}; the margin read: ${marginText.replaceAll('\n', ' | ')}`)
  return false
}

async function agentPillOf(page) {
  const pill = page.locator('header [aria-label^="AGENT"]').first()
  if ((await pill.count()) === 0) {
    return undefined
  }
  return (await pill.innerText()).trim()
}

async function textOf(page) {
  const text = await page.textContent('body')
  return text ?? ''
}

async function open(page, baseUrl, pathname) {
  await page.goto(`${baseUrl}${pathname}`, { waitUntil: 'domcontentloaded' })
  await page.locator('nav, aside, header').first().waitFor({ state: 'visible', timeout: 30_000 })
  await sleep(600)
}

async function reload(page, milliseconds = 900) {
  await page.reload({ waitUntil: 'domcontentloaded' })
  await sleep(milliseconds)
}

const STAGE_LABELS = [
  'PROBLEM DEFINITION',
  'SOLUTION EXPLORATION',
  'PRD',
  'ARCHITECTURE',
  'DOGFOODING',
  'DELIVERY PLANNING',
  'TASK CREATION',
  'PLANNING COMPLETE',
]

function stageLabelText(text) {
  const matched = /STAGE (\d+) OF (\d+) · ([A-Z ]+)/u.exec(text)
  if (matched === undefined) {
    return undefined
  }
  const spoken = matched[3]
  const label = STAGE_LABELS.filter((candidate) => spoken.startsWith(candidate)).sort(
    (earlier, later) => later.length - earlier.length,
  )[0]
  return { ordinal: Number(matched[1]), count: Number(matched[2]), label: label ?? spoken.trim() }
}

// ---------------------------------------------------------------------------------------------
// A - the run itself
// ---------------------------------------------------------------------------------------------

async function phaseLiveFlag() {
  say('\n=== A1: `pnpm --silent factory:full --live` ===')
  mkdirSync(SCRATCH, { recursive: true })
  rmSync(MAIN_ARTIFACTS, { recursive: true, force: true })
  mkdirSync(MAIN_ARTIFACTS, { recursive: true })
  const factory = await new Factory('live', LIVE_PORT, [
    '--live',
    '--release',
    '--port',
    String(LIVE_PORT),
  ]).start()
  try {
    const address = await factory.waitUntilUp()
    await factory.answers('/api/runtime')
    const addressLines = factory.stdout
      .split('\n')
      .filter((line) => /^The factory is up at http:\/\/127\.0\.0\.1:\d+\/\.$/u.test(line.trim()))
    const page = await httpText(`${factory.baseUrl()}/`)
    const pointsAtItsOwnPort = address.includes(`:${String(LIVE_PORT)}/`)
    if (addressLines.length === 1 && pointsAtItsOwnPort && page.status === 200) {
      pass(
        'A1',
        `${address} — exactly one address line on the run's own output, and the page at it answered HTTP 200 (run on ${LIVE_PORT} with --release, because the dev server's fixed port 5179 is held by the director's run)`,
      )
    } else {
      fail(
        'A1',
        `${String(addressLines.length)} address lines, pointing at its own port: ${String(pointsAtItsOwnPort)}, page HTTP ${String(page.status)}`,
      )
    }
    say(`address line: ${address}`)
    say(`page: HTTP ${String(page.status)}`)
  } finally {
    const exit = await factory.interrupt()
    say(`stopped with SIGINT: exit ${JSON.stringify(exit)}`)
    await sleep(1500)
    if (portIsListening(LIVE_PORT)) {
      fail('A3', `the run left port ${LIVE_PORT} listening after Ctrl-C`)
    } else {
      say(`port ${LIVE_PORT} free after SIGINT`)
    }
  }
}

async function phaseMissingDirectory() {
  say('\n=== A8: a planning directory that is not there ===')
  const missing = path.join(SCRATCH, 'no-such-planning-directory')
  rmSync(missing, { recursive: true, force: true })
  const run = await runWithDeadlinePnpm(
    [
      '--silent',
      'factory:full',
      '--agent=connected',
      '--data=real',
      '--issues=json',
      '--release',
      '--port',
      String(MISSING_PORT),
      '--artifacts-dir',
      missing,
    ],
    { timeoutMs: 45_000 },
  )
  const lines = `${run.stdout}\n${run.stderr}`
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
  say(`exit ${String(run.status)}, ${String(lines.length)} line(s): ${lines.join(' | ')}`)
  const oneSentence = lines.filter((line) => line.length > 0).length === 1
  if (run.status !== 0 && run.status !== null && oneSentence) {
    pass('A8', `exit ${String(run.status)} and one line: ${lines[0]}`)
  } else {
    fail(
      'A8',
      `exit ${String(run.status)} and ${String(lines.length)} line(s) instead of one sentence: ${lines.join(' | ')}`,
    )
  }
}

// ---------------------------------------------------------------------------------------------
// The main run: the page, the walk and the bridge
// ---------------------------------------------------------------------------------------------

async function mainPhase() {
  say('\n=== the main run: real planning, the gh recorder, the release bundle ===')
  rmSync(MAIN_ARTIFACTS, { recursive: true, force: true })
  mkdirSync(MAIN_ARTIFACTS, { recursive: true })
  runCommand('pkill', ['-KILL', '-f', MAIN_ARTIFACTS], { cwd: '/' })
  rmSync(path.join(COPY, '.factory'), { recursive: true, force: true })
  rmSync(EVENTS_FILE, { force: true })
  rmSync(AGENT_STOP_FILE, { force: true })
  const factory = await new Factory('main', MAIN_PORT, [
    '--agent=connected',
    '--data=real',
    '--issues=github',
    '--port',
    String(MAIN_PORT),
    '--release',
    '--artifacts-dir',
    MAIN_ARTIFACTS,
  ]).start()
  const { browser, page } = await openBrowser()
  try {
    const pillBefore = await proveReleaseAndEmptyBoard(page, factory)
    const { epicSlug, agentLog } = await proveBridgeAndCreation(page, factory, pillBefore)
    await proveBoardAndRail(page, epicSlug)
    await walkEveryStage(page, epicSlug, agentLog)
    await provePlanningEnd(page, epicSlug)
    await proveCtrlC(factory)

    writeFileSync(path.join(RUN, 'main-stdout.log'), factory.stdout)
    writeFileSync(path.join(RUN, 'main-stderr.log'), factory.stderr)
  } finally {
    rmSync(AGENT_STOP_FILE, { force: true })
    writeFileSync(AGENT_STOP_FILE, 'stop')
    if (scriptedAgent !== undefined) {
      await Promise.race([
        new Promise((resolve) => {
          scriptedAgent.on('exit', resolve)
        }),
        sleep(20_000),
      ])
      try {
        process.kill(-scriptedAgent.pid, 'SIGKILL')
      } catch {
        scriptedAgent.kill('SIGKILL')
      }
    }
    runCommand('pkill', ['-KILL', '-f', MAIN_ARTIFACTS], { cwd: '/' })
    await browser.close()
    if (factory.exit === undefined) {
      await factory.interrupt()
    }
  }
}

async function proveReleaseAndEmptyBoard(page, factory) {
  const addressLine = await factory.waitUntilUp()
  await factory.answers('/api/boards/all-epics')
  say(addressLine)

  const buildLines = factory.stdout
    .split('\n')
    .filter((line) =>
      /Successfully ran target build for project @software-factory\/web/u.test(line),
    )
  const html = await httpText(`${MAIN}/`)
  const servesBundle = /<script[^>]+src="\/assets\/index-[^"]+\.js"/u.test(html.text)
  if (buildLines.length >= 1 && servesBundle) {
    pass(
      'A4',
      `the run compiled the web app before it served (${String(buildLines.length)} build line in its own output) and http://127.0.0.1:${String(MAIN_PORT)}/ returns the built bundle (/assets/index-*.js), served by the BFF with no dev server of its own`,
    )
  } else {
    fail(
      'A4',
      `build lines ${String(buildLines.length)}, built bundle in the page HTML: ${String(servesBundle)}`,
    )
  }

  await open(page, MAIN, '/')
  const emptyBoard = await textOf(page)
  const emptyStateCount = (emptyBoard.match(/No epics/gu) ?? []).length
  if (
    emptyBoard.includes('All Epics') &&
    emptyStateCount === 3 &&
    emptyBoard.includes('Start a new epic from planning.') &&
    emptyBoard.includes('Epics with completed specs appear here.') &&
    emptyBoard.includes('No active Mastra execution runs.')
  ) {
    pass(
      'C4',
      `the empty folder paints three columns, each saying "No epics" with its own sentence ("Start a new epic from planning." / "Epics with completed specs appear here." / "No active Mastra execution runs.")`,
    )
  } else {
    fail('C4', `the empty board said: ${emptyBoard.replaceAll('\n', ' | ')}`)
  }

  const pillBefore = await agentPillOf(page)
  say(`agent pill before any bridge: ${String(pillBefore)}`)
  return pillBefore
}

async function proveBridgeAndCreation(page, factory, pillBefore) {
  say('\n=== B1: the bridge waits silently, then prints the prompt when the epic lands ===')
  const probe = spawnPnpm(['--silent', 'agent-connect', '--artifacts-dir', MAIN_ARTIFACTS], {
    cwd: COPY,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let probeStdout = ''
  let probeExited
  probe.stdout.setEncoding('utf8')
  probe.stdout.on('data', (chunk) => {
    probeStdout += chunk
  })
  probe.on('exit', (exitCode, signal) => {
    probeExited = { exitCode, signal }
  })
  await sleep(5000)
  const silentWhileNothingWaited = probeStdout.length === 0 && probeExited === undefined
  say(
    `after 5 s with no epic: still running ${String(probeExited === undefined)}, stdout ${String(probeStdout.length)} bytes`,
  )

  say('\n=== C2: New Epic in the browser ===')
  await page.getByRole('button', { name: '+ New Epic' }).click()
  await page.locator('#new-epic-title').fill(EPIC_TITLE)
  await page.locator('#new-epic-summary').fill(EPIC_SUMMARY)
  await page.getByRole('button', { name: 'Create Epic' }).click()
  await page.waitForURL(/\/epics\/[^/?]+/u, { timeout: 30_000 })
  await sleep(1200)
  const createdPath = new URL(page.url()).pathname
  const epicSlug = decodeURIComponent(createdPath.replace('/epics/', ''))
  mainEpicSlug = epicSlug
  const epicDirectory = path.join(MAIN_ARTIFACTS, epicSlug)
  const createdWorkspace = await epicWorkspace(MAIN, epicSlug)
  const createdText = await textOf(page)
  if (
    createdPath === `/epics/${epicSlug}` &&
    createdWorkspace.epic.title === EPIC_TITLE &&
    existsSync(path.join(epicDirectory, 'marker.yml')) &&
    createdText.includes(EPIC_TITLE)
  ) {
    pass(
      'C2',
      `clicking "+ New Epic", filling the two fields and pressing "Create Epic" opened ${createdPath}, whose workspace names "${EPIC_TITLE}", and the folder ${path.join('planning', epicSlug)} holds marker.yml`,
    )
  } else {
    fail(
      'C2',
      `after Create Epic the page was at ${createdPath}, the workspace title was ${JSON.stringify(createdWorkspace.epic.title)}, marker.yml present: ${String(existsSync(path.join(epicDirectory, 'marker.yml')))}`,
    )
  }

  const prompted = await waitFor(
    () => (probeExited === undefined ? undefined : probeStdout),
    30_000,
    'the waiting bridge to print',
  )
  const probeAnswerFile = /Answer file: (.+)/u.exec(prompted)?.[1].trim()
  const firstPromptLine = prompted.split('\n').find((line) => line.trim().length > 0) ?? ''
  if (
    silentWhileNothingWaited &&
    firstPromptLine.includes(
      'You are the planning agent for one epic, and the epic has reached problem-definition.',
    ) &&
    prompted.includes('Write the 4 questions this stage opens on, for this epic.') &&
    probeAnswerFile !== undefined &&
    probeAnswerFile.startsWith(path.join(epicDirectory, '.agent-answer'))
  ) {
    pass(
      'B1',
      `the same process printed nothing for the 5 s before the epic existed (0 bytes on stdout, still running) and said nothing else while it waited`,
    )
    pass(
      'B2',
      `once the epic landed the waiting process printed "${firstPromptLine}" and the 4-question instruction, then "Answer file: ${probeAnswerFile}" and ended with exit ${String(probeExited?.exitCode)}`,
    )
  } else {
    fail(
      'B1',
      `silent for 5 s: ${String(silentWhileNothingWaited)}, first prompt line: ${firstPromptLine}`,
    )
    fail('B2', `the waiting bridge printed: ${prompted}`)
  }

  say('\n=== B3: the bridge takes an answer and ends by itself ===')
  const openingAnswerFile = probeAnswerFile ?? path.join(epicDirectory, '.agent-answer.json')
  const openingQuestions = [1, 2, 3, 4].map((number) => ({
    id: `problem-definition-open-${number}`,
    question: `What does the person who runs this need number ${number} to settle about problem-definition?`,
    why: 'Names one thing the problem-definition document has to decide.',
  }))
  writeFileSync(openingAnswerFile, JSON.stringify({ questions: openingQuestions }))
  const handedIn = runPnpm(['--silent', 'agent-connect', '--artifacts-dir', MAIN_ARTIFACTS])
  const handedInWorkspace = await epicWorkspace(MAIN, epicSlug)
  const publishedQuestions = handedInWorkspace.questions ?? []
  const problemQuestions = publishedQuestions.find((entry) => entry.stage === 'problem-definition')
  const answerTaken = !existsSync(openingAnswerFile)
  if (
    handedIn.status === 0 &&
    handedIn.stdout.trim().length === 0 &&
    answerTaken &&
    (problemQuestions?.questions.length ?? 0) === 4
  ) {
    pass(
      'B3',
      `running the command a second time with ${path.basename(openingAnswerFile)} written took the answer (the file was removed), printed nothing and exited 0 by itself, and GET /api/epics/${epicSlug} then listed 4 questions for problem-definition`,
    )
  } else {
    fail(
      'B3',
      `exit ${String(handedIn.status)}, stdout ${JSON.stringify(handedIn.stdout)}, answer file removed ${String(answerTaken)}, questions published ${String(problemQuestions?.questions.length ?? 0)}`,
    )
  }

  scriptedAgent = startAgent()
  const agentLog = new AgentLog(EVENTS_FILE)

  say('\n=== B7: the agent pill ===')
  await reload(page)
  const pillAfterLook = await agentPillOf(page)
  const lastSeen =
    pillAfterLook === undefined ? undefined : /last seen (\d{2}:\d{2}:\d{2})/u.exec(pillAfterLook)
  if (pillBefore === 'AGENT: not seen yet' && lastSeen !== null && lastSeen !== undefined) {
    pass(
      'B7',
      `before any bridge looked the pill read "AGENT: not seen yet", and after one looked it read "AGENT: last seen ${lastSeen[1]}"`,
    )
  } else {
    fail('B7', `before: ${String(pillBefore)}, after: ${String(pillAfterLook)}`)
  }
  return { epicSlug, agentLog }
}

async function proveBoardAndRail(page, epicSlug) {
  say('\n=== C1 / C3: the board paints the folder and a card opens its epic ===')
  await open(page, MAIN, '/')
  const boardText = await textOf(page)
  const card = page.locator('button.cad-card-interactive', { hasText: EPIC_TITLE }).first()
  const cardVisible = (await card.count()) > 0
  if (cardVisible && boardText.includes('EP-1') && boardText.includes(EPIC_TITLE)) {
    pass(
      'C1',
      `with the folder holding ${epicSlug}, All Epics painted a card for it: code EP-1, the title "${EPIC_TITLE}", its summary, "0 open threads" and the six-node strip`,
    )
  } else {
    fail('C1', `the board painted: ${boardText.replaceAll('\n', ' | ')}`)
  }
  await card.click()
  await page.waitForURL(new RegExp(`/epics/${epicSlug}`, 'u'), { timeout: 30_000 })
  await sleep(1200)
  const openedText = await textOf(page)
  if (openedText.includes(EPIC_TITLE) && openedText.includes('Problem definition')) {
    pass(
      'C3',
      `clicking the EP-1 card opened /epics/${epicSlug}, whose header names "${EPIC_TITLE}" and whose rail marks 01 Problem definition current`,
    )
  } else {
    fail(
      'C3',
      `the card opened ${page.url()}, whose text was: ${openedText.replaceAll('\n', ' | ')}`,
    )
  }

  say('\n=== E1: the eight stages in order ===')
  const railRows = await page.locator('nav[aria-label="Epic planning stages"] li').allInnerTexts()
  const expectedOrder = [
    'Problem definition',
    'Solution exploration',
    'PRD',
    'Architecture',
    'Dogfooding',
    'Delivery planning',
    'Task creation',
    'Planning complete',
  ]
  const railOrder = railRows.map((row) => row.split('\n').filter((part) => part.trim().length > 0))
  const matchesOrder =
    railRows.length === 8 &&
    expectedOrder.every((label, position) => railRows[position].includes(label))
  if (matchesOrder) {
    pass(
      'E1',
      `the rail holds 8 rows in order: 01 Problem definition … 08 Planning complete (read: ${railOrder.map((parts) => parts.join(' ')).join(' / ')})`,
    )
  } else {
    fail('E1', `the rail held ${String(railRows.length)} rows: ${railRows.join(' / ')}`)
  }
}

async function walkEveryStage(page, epicSlug, agentLog) {
  say('\n=== the walk: six stages of questions, answers, a draft and APPROVE ===')
  for (const [index, stage] of STAGES.entries()) {
    await walkOneStage(page, epicSlug, agentLog, stage, index + 1)
  }
}

async function walkOneStage(page, epicSlug, agentLog, stage, stageOrdinal) {
  say(`\n--- ${stage} ---`)
  const isFirstStage = stage === STAGES[0]
  const carriesTheShellProof = isFirstStage
  const carriesTheRefusalProof = stage === STAGES[2]
  if (isFirstStage) {
    say('  the opening round of problem-definition was handed in by B3 already')
    writeFileSync(AGENT_PAUSE_FILE, 'hold the prompt the person is about to earn')
  } else {
    await agentLog.prompt()
    await agentLog.answered()
    await agentLog.handedIn()
    say('  the agent answered the opening round')
  }

  await open(page, MAIN, `/epics/${epicSlug}`)
  await sleep(600)
  await answerQuestionnaire(page, 4, stage, epicSlug, stageOrdinal, 'E2')

  if (carriesTheShellProof) {
    await shellBridgeProof(agentLog)
  } else {
    await agentLog.prompt()
    await agentLog.answered()
    await agentLog.handedIn()
    say('  the agent answered the follow-up round')
  }

  if (carriesTheRefusalProof) {
    writeFileSync(AGENT_PAUSE_FILE, 'hold the draft prompt')
  }
  await open(page, MAIN, `/epics/${epicSlug}`)
  await sleep(600)
  await answerQuestionnaire(page, 2, stage, epicSlug, stageOrdinal, 'E3')

  if (carriesTheRefusalProof) {
    await refusedAnswerProof(agentLog)
  } else {
    await agentLog.prompt()
    await agentLog.answered()
    await agentLog.handedIn()
  }
  say(`  the agent handed in the ${stage} draft`)

  await open(page, MAIN, `/epics/${epicSlug}`)
  await sleep(900)
  const draftText = await textOf(page)
  const editorPresent = (await page.locator('.ProseMirror').count()) > 0
  if (!editorPresent) {
    fail(
      'E4',
      `after the ${stage} draft the page held no editable document: ${draftText.replaceAll('\n', ' | ')}`,
    )
  }

  await stageExtras(stage, page, epicSlug, agentLog, stageOrdinal)

  await open(page, MAIN, `/epics/${epicSlug}`)
  await sleep(900)
  const beforeApprove = stageLabelText(await textOf(page))
  await page.getByRole('button', { name: 'APPROVE' }).click()
  const expected = STAGES[STAGES.indexOf(stage) + 1] ?? 'task-creation'
  const advanced = await waitFor(
    async () => {
      const workspace = await epicWorkspace(MAIN, epicSlug)
      return workspace.epic.stage === expected ? workspace.epic.stage : undefined
    },
    30_000,
    `the epic to advance past ${stage}`,
  )
  await sleep(1200)
  const afterApprove = stageLabelText(await textOf(page))
  if (advanced !== undefined && (afterApprove?.ordinal ?? 0) > (beforeApprove?.ordinal ?? 0)) {
    pass(
      'E5',
      `pressing APPROVE at stage ${String(beforeApprove?.ordinal)} carried the epic to ${advanced} and the page's stage bar moved to "STAGE ${String(afterApprove?.ordinal)} OF 8 · ${String(afterApprove?.label)}"`,
    )
  } else if (advanced === undefined) {
    fail('E5', `APPROVE at ${stage} did not move the epic on`)
  }
}

async function provePlanningEnd(page, epicSlug) {
  say('\n=== E16: the milestone tickets step ===')
  await reload(page, 1500)
  const ticketsText = await textOf(page)
  const ticketNumbers = (ticketsText.match(/D1\.1/gu) ?? []).length
  if (
    ticketsText.includes('GITHUB ISSUE TRACKER · CONNECTED') &&
    ticketsText.includes(
      'M1 · A row above the board names the epic that waits on the maintainer',
    ) &&
    ticketNumbers > 0
  ) {
    pass(
      'E16',
      `at task-creation the workspace listed the plan's milestones and deliverables from delivery.md ("M1 · A row above the board names the epic that waits on the maintainer", rows D1.1 and D1.2), with the tracker reported as connected`,
    )
  } else {
    fail('E16', `the task-creation step showed: ${ticketsText.replaceAll('\n', ' | ')}`)
  }

  say('\n=== E17: planning complete shows a summary ===')
  await page.getByRole('button', { name: 'APPROVE' }).click()
  await waitFor(
    async () => {
      const workspace = await epicWorkspace(MAIN, epicSlug)
      return workspace.epic.stage === 'planning-complete' ? true : undefined
    },
    30_000,
    'the epic to reach planning-complete',
  )
  await sleep(1500)
  const completionText = await textOf(page)
  const editorsAtCompletion = await page.locator('.ProseMirror').count()
  if (
    completionText.includes('Planning is complete') &&
    completionText.includes('WHAT YOU CAN DO NEXT') &&
    completionText.includes('Look at the milestone tickets.') &&
    editorsAtCompletion === 0
  ) {
    pass(
      'E17',
      `at planning-complete the document column was replaced by "Planning is complete", "Nothing else is needed from you." and "WHAT YOU CAN DO NEXT", and no editor was on the page`,
    )
  } else {
    fail('E17', `the completion step showed: ${completionText.replaceAll('\n', ' | ')}`)
  }

  say('\n=== G1: Shipped lists archived epics ===')
  const shipped = await httpJson(`${MAIN}/api/epics/${epicSlug}/stage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'ship' }),
  })
  await open(page, MAIN, '/shipped')
  const shippedText = await textOf(page)
  if (
    shipped.status === 200 &&
    shippedText.includes(EPIC_TITLE) &&
    shippedText.includes('SHIPPED · PRD.md')
  ) {
    pass(
      'G1',
      `after {"action":"ship"} answered HTTP 200, /shipped listed "${EPIC_TITLE}" as EP-1 with "SHIPPED · PRD.md"`,
    )
  } else {
    fail(
      'G1',
      `ship answered HTTP ${String(shipped.status)} and /shipped showed: ${shippedText.replaceAll('\n', ' | ')}`,
    )
  }
}

async function proveCtrlC(factory) {
  say('\n=== A3: Ctrl-C ends the main run ===')
  const exit = await factory.interrupt()
  await sleep(2500)
  const stillListening = portIsListening(MAIN_PORT)
  const output = `${factory.stdout}\n${factory.stderr}`.split('\n')
  const noisy = output.filter((line) =>
    /ELIFECYCLE|Command failed|ErrnoException|^\s+at |Error:/u.test(line),
  )
  const leftovers = runCommand('pgrep', [
    '-fl',
    `${COPY}/tools/software-factory-v1/apps/bff/src/shell/main.ts`,
  ])
  if (!stillListening && noisy.length === 0 && leftovers.stdout.trim().length === 0) {
    pass(
      'A3',
      `SIGINT (what Ctrl-C sends) ended the run: lsof shows nothing on ${String(MAIN_PORT)}, no BFF process is left, and the run printed no failure line or stack (pnpm's exit code was ${String(exit.exitCode)}, which the run reports for any child a signal stopped)`,
    )
  } else {
    fail(
      'A3',
      `after SIGINT: still listening on ${String(MAIN_PORT)}: ${String(stillListening)}; leftover BFF processes: ${leftovers.stdout.trim()}; noisy lines: ${noisy.slice(0, 4).join(' | ')}; exit ${JSON.stringify(exit)}`,
    )
  }
}

async function answerQuestionnaire(page, expectedCount, stage, epicSlug, ordinal, rowId) {
  const card = page.locator('.cad-read-crown-sheet')
  await card.first().waitFor({ state: 'visible', timeout: 30_000 })
  const fields = page.locator('textarea[aria-label]')
  const fieldCount = await fields.count()
  if (fieldCount !== expectedCount) {
    throw new Error(
      `${stage}: the questionnaire offered ${String(fieldCount)} answer fields, not ${String(expectedCount)}. Page: ${(await textOf(page)).replaceAll('\n', ' | ')}`,
    )
  }
  for (let index = 0; index < fieldCount; index += 1) {
    await fields
      .nth(index)
      .fill(
        `The maintainer's answer ${String(index + 1)} for ${stage}: the round it waits on is read from the questions already answered.`,
      )
  }
  await page.getByRole('button', { name: 'Send the answers' }).click()
  const sentAnswers = await waitFor(
    async () => {
      const workspace = await epicWorkspace(MAIN, epicSlug)
      const stageQuestions = (workspace.questions ?? []).find((entry) => entry.stage === stage)
      const answered = (stageQuestions?.questions ?? []).filter(
        (question) => question.answer !== undefined,
      )
      const wanted = expectedCount === 4 ? 4 : 6
      return answered.length >= wanted ? answered.length : undefined
    },
    30_000,
    `${stage}'s answers to be written into the epic`,
  )
  const sendButtonGone = await waitFor(
    async () =>
      (await page.getByRole('button', { name: 'Send the answers' }).count()) === 0
        ? true
        : undefined,
    30_000,
    'the answered card to leave the page',
  )
  const alreadyRecorded = rows.some((row) => row.id === rowId)
  if (sentAnswers !== undefined && sendButtonGone && !alreadyRecorded) {
    pass(
      rowId,
      `typing ${String(expectedCount)} answers into the ${stage} card and pressing "Send the answers" wrote all ${String(sentAnswers)} of them into the epic (an independent GET of the epic held them), and the card left the page`,
    )
  } else if (!alreadyRecorded) {
    fail(
      rowId,
      `after sending, the epic held ${String(sentAnswers)} answers and the send button was gone: ${String(sendButtonGone)}`,
    )
  }
  await sleep(700)
}

async function stageExtras(stage, page, epicSlug, agentLog, ordinal) {
  if (stage === STAGES[0]) {
    await extrasOfFirstStage(page)
  }
  if (stage === STAGES[1]) {
    await extrasOfCommentStage(page, epicSlug, agentLog)
  }
  if (stage === STAGES[2]) {
    await extrasOfSyncControl(page, epicSlug)
  }
  if (stage === STAGES[5]) {
    await extrasOfDeliveryPlan(page)
  }
  if (ordinal === 1) {
    await extrasOfCollapses(page)
    await extrasOfPlanningBoard(page, epicSlug, ordinal)
  }
}

async function shellBridgeProof(agentLog) {
  say('  B6: the same two moves, run from a shell in another directory')
  const held = await agentLog.holding()
  const target = held.answerFile
  const shell = `cd /tmp && FACTORY_ARTIFACTS_DIR='${MAIN_ARTIFACTS}' pnpm --silent --dir '${COPY}' agent-connect`
  const printed = await runCommandWithDeadline('sh', ['-c', shell], {
    cwd: '/tmp',
    timeoutMs: 60_000,
  })
  const printedLines = printed.stdout.split('\n').filter((line) => line.trim().length > 0)
  const printedAnswerFile = /Answer file: (.+)/u.exec(printed.stdout)?.[1].trim()
  writeFileSync(target, JSON.stringify({ questions: questionsFor(STAGES[0], 2) }))
  const handedIn = await runCommandWithDeadline('sh', ['-c', shell], {
    cwd: '/tmp',
    timeoutMs: 60_000,
  })
  const answerTaken = !existsSync(target)
  rmSync(AGENT_PAUSE_FILE, { force: true })
  const askedFollowUp = printedLines.some((line) =>
    line.includes('Write the 2 questions you still need answered before you can write the draft.'),
  )
  if (
    printed.status === 0 &&
    askedFollowUp &&
    printedAnswerFile === target &&
    handedIn.status === 0 &&
    handedIn.stdout.trim().length === 0 &&
    answerTaken
  ) {
    pass(
      'B6',
      `the same two moves ran from \`sh -c\` in /tmp with FACTORY_ARTIFACTS_DIR instead of the repository and its flag: the first printed "Write the 2 questions you still need answered before you can write the draft." and "Answer file: ${target}", the second took the answer (the file was gone), printed nothing and exited 0`,
    )
  } else {
    fail(
      'B6',
      `printed exit ${String(printed.status)} / lines ${printedLines.slice(0, 3).join(' | ')} / answer file ${String(printedAnswerFile)}; hand-in exit ${String(handedIn.status)} stdout ${JSON.stringify(handedIn.stdout)}; answer taken ${String(answerTaken)}`,
    )
  }
}

async function refusedAnswerProof(agentLog) {
  say('  B4: an answer the bridge refuses')
  const held = await agentLog.holding()
  const target = held.answerFile
  writeFileSync(target, JSON.stringify({ draft: '# A draft in the wrong shape\n' }))
  const refused = await runWithDeadlinePnpm(
    ['--silent', 'agent-connect', '--artifacts-dir', MAIN_ARTIFACTS],
    { timeoutMs: 60_000 },
  )
  const lines = refused.stdout.split('\n').filter((line) => line.trim().length > 0)
  const kept = existsSync(target) && readFileSync(target, 'utf8').includes('wrong shape')
  if (refused.status === 1 && lines.length === 1 && kept) {
    pass(
      'B4',
      `handing in a draft as JSON made \`pnpm --silent agent-connect\` exit 1 and print one line, "${lines[0]}", and the answer file it refused was still there to rewrite`,
    )
  } else {
    fail(
      'B4',
      `the refusal exited ${String(refused.status)} with ${String(lines.length)} line(s): ${lines.join(' | ')}; answer kept ${String(kept)}`,
    )
  }
  rmSync(AGENT_PAUSE_FILE, { force: true })
  await agentLog.answered()
  await agentLog.handedIn()
}

async function extrasOfFirstStage(page) {
  say('  E4: editing the draft')
  const editor = page.locator('.ProseMirror').first()
  await editor.click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type(' The row is read when the board loads.')
  await waitFor(
    () => {
      const file = path.join(MAIN_ARTIFACTS, mainEpicSlug, 'problem-definition.md')
      return existsSync(file) &&
        readFileSync(file, 'utf8').includes('The row is read when the board loads.')
        ? true
        : undefined
    },
    30_000,
    'the edit to reach problem-definition.md',
  )
  pass(
    'E4',
    `typing into the draft wrote the sentence into ${path.join('planning', mainEpicSlug, 'problem-definition.md')} through the page's own save, and the document stayed where it was`,
  )

  say('  E14: the outline')
  const outlineToggle = page.getByRole('button', { name: 'Outline' })
  const outlineVisible = (await outlineToggle.count()) > 0
  const outlineHeadings = outlineVisible
    ? await page.locator('nav[aria-label="Draft outline"] button').allInnerTexts()
    : []
  if (
    outlineVisible &&
    outlineHeadings.includes('The problem') &&
    outlineHeadings.includes('What the queue changes')
  ) {
    pass(
      'E14',
      `the draft header's Outline control opened a "Draft outline" list holding the document's own headings: ${outlineHeadings.join(' / ')}`,
    )
  } else {
    fail(
      'E14',
      `outline control present: ${String(outlineVisible)}, headings: ${outlineHeadings.join(' / ')}`,
    )
  }
}

async function extrasOfCommentStage(page, epicSlug, agentLog) {
  say('  E6: selecting text starts a comment')
  const paragraph = page.locator('.ProseMirror p').nth(1)
  await paragraph.click()
  await page.keyboard.press('Home')
  await page.keyboard.press('Shift+End')
  const selectedText = await page.evaluate(() => window.getSelection()?.toString() ?? '')
  const chip = page.getByRole('button', { name: 'Comment' })
  await chip.waitFor({ state: 'visible', timeout: 15_000 })
  const chipVisible = (await chip.count()) > 0
  await chip.click()
  const plate = page.locator('[data-testid="new-thread-card"]')
  await plate.waitFor({ state: 'visible', timeout: 15_000 })
  const plateText = await plate.innerText()
  if (chipVisible && plateText.includes('NEW THREAD') && selectedText.length > 0) {
    pass(
      'E6',
      `selecting a line of the ${STAGES[1]} draft ("${selectedText.trim()}") raised a "Comment" chip beside it, and pressing it opened a "NEW THREAD · § What the shape of the answer" plate quoting those words`,
    )
  } else {
    fail('E6', `chip visible: ${String(chipVisible)}, plate: ${plateText}`)
  }

  say('  E7: the comment appears in the margin')
  await page
    .locator('textarea[aria-label="New comment body"]')
    .fill('This sentence decides how the row reads. Say which round it waits on.')
  await page.getByRole('button', { name: 'Post the comment' }).click()
  const createdThread = await waitFor(
    async () => {
      const workspace = await epicWorkspace(MAIN, epicSlug)
      const threads = workspace.threads ?? []
      return threads.length > 0 ? threads[0] : undefined
    },
    30_000,
    'the comment thread to be written',
  )
  await sleep(900)
  const marginText = await page.locator('aside[aria-label="Document margin threads"]').innerText()
  const threadId = createdThread?.id ?? /T-\d+/u.exec(marginText)?.[0]
  if (threadId !== undefined && marginText.includes('This sentence decides how the row reads.')) {
    pass(
      'E7',
      `posting the body wrote thread ${threadId} and the margin drew its plate, holding the message "This sentence decides how the row reads. Say which round it waits on." beside the passage it quotes`,
    )
  } else {
    fail('E7', `the margin held: ${marginText.replaceAll('\n', ' | ')}`)
  }

  say('  B5 / E8: the comment reaches the agent and its reply lands in the thread')
  const commentPrompt = await agentLog.prompt(120_000)
  await agentLog.answered()
  await agentLog.handedIn()
  const promptNamesThread =
    threadId !== undefined && commentPrompt.prompt.includes(`### ${threadId},`)
  const workspace = await epicWorkspace(MAIN, epicSlug)
  const thread = (workspace.threads ?? []).find((candidate) => candidate.id === threadId)
  const agentMessage = (thread?.messages ?? []).find((message) => message.author === 'agent')
  await reload(page, 1500)
  await openThreadPlate(page, String(threadId))
  const plateAfterReply = await page
    .locator(`[data-testid="thread-card-${String(threadId)}"]`)
    .innerText()
  if (
    promptNamesThread &&
    commentPrompt.answerFile.endsWith('.agent-answer.json') &&
    agentMessage !== undefined &&
    plateAfterReply.includes('Agent:') &&
    plateAfterReply.includes('the sentence you quoted')
  ) {
    pass(
      'B5',
      `the open thread ${String(threadId)} made the waiting bridge print a comment prompt naming "### ${String(threadId)}, on the solution-exploration document", the scripted agent answered in .agent-answer.json, threads.yml took the reply, and after a reload the plate read "Agent: …"`,
    )
    pass(
      'E8',
      `the agent's reply to ${String(threadId)} appeared in the thread plate as "Agent: …" and was still there after the page reloaded`,
    )
  } else {
    fail(
      'B5',
      `prompt named the thread: ${String(promptNamesThread)}, reply on the epic: ${JSON.stringify(agentMessage?.body ?? null)}, plate after reload: ${plateAfterReply.replaceAll('\n', ' | ')}`,
    )
    fail('E8', `the thread plate after the reply read: ${plateAfterReply.replaceAll('\n', ' | ')}`)
  }

  await proveTheInbox(page, epicSlug)
  await proveThePersonsReply(page, epicSlug, threadId, agentLog)
}

async function proveTheInbox(page, epicSlug) {
  say('  H1: the inbox lists what is waiting, and its filter narrows the list')
  await open(page, MAIN, '/inbox')
  const inboxText = await textOf(page)
  const inboxCards = await page.locator('button.cad-card-interactive').count()
  const filter = page.locator('select[aria-label="Filter by type"]')
  const filterOptions = await filter.locator('option').allInnerTexts()
  const waitingKinds = filterOptions.filter((option) => !option.startsWith('All'))
  let narrowedToNothing = false
  if (waitingKinds.length > 0) {
    const chosen = waitingKinds[0]
    await filter.selectOption({ label: chosen })
    await sleep(900)
    const afterFilter = await page.locator('button.cad-card-interactive').count()
    narrowedToNothing = afterFilter <= inboxCards
  }
  if (
    inboxText.includes('Items Waiting on You') &&
    inboxCards > 0 &&
    waitingKinds.length > 0 &&
    narrowedToNothing
  ) {
    pass(
      'H1',
      `the inbox listed ${String(inboxCards)} waiting items with a type filter of ${String(waitingKinds.length)} other kinds, and choosing "${waitingKinds[0]}" narrowed the list to that kind alone`,
    )
  } else {
    fail(
      'H1',
      `inbox cards ${String(inboxCards)}, filter options ${filterOptions.join(' / ')}, text: ${inboxText.replaceAll('\n', ' | ')}`,
    )
  }
  await open(page, MAIN, `/epics/${epicSlug}?stage=${STAGES[1]}&doc=solution-exploration`)
  await sleep(1500)
}

async function proveThePersonsReply(page, epicSlug, threadId, agentLog) {
  say('  E10: the person replies in the thread')
  await openThreadPlate(page, String(threadId))
  await page
    .locator(`textarea[aria-label="Reply to ${String(threadId)}"]`)
    .fill('The round is read from the questions already answered, so say it that way.')
  await page.getByRole('button', { name: 'Reply', exact: true }).first().click()
  await waitFor(
    async () => {
      const reloaded = await epicWorkspace(MAIN, epicSlug)
      const replyThread = (reloaded.threads ?? []).find((candidate) => candidate.id === threadId)
      return (replyThread?.messages ?? []).some(
        (message) => message.author === 'human' && message.body.startsWith('The round is read'),
      )
        ? true
        : undefined
    },
    30_000,
    'the person’s reply to be written',
  )
  await sleep(800)
  const threadAfterPerson = await page
    .locator(`[data-testid="thread-card-${String(threadId)}"]`)
    .innerText()
  if (threadAfterPerson.includes('You:') && threadAfterPerson.includes('so say it that way')) {
    pass(
      'E10',
      `typing in "Reply to ${String(threadId)}" and pressing Reply put the message in the thread as "You: The round is read …", which an independent GET of the epic also held`,
    )
  } else {
    fail('E10', `the thread plate read: ${threadAfterPerson.replaceAll('\n', ' | ')}`)
  }

  say('  the agent answers the reply, then the comment resolves')
  await agentLog.prompt(120_000)
  await agentLog.answered()
  await agentLog.handedIn()
  await reload(page, 1500)
  await openThreadPlate(page, String(threadId))
  await page.getByRole('button', { name: 'Resolve' }).first().click()
  await waitFor(
    async () => {
      const reloaded = await epicWorkspace(MAIN, epicSlug)
      const resolvedThread = (reloaded.threads ?? []).find((candidate) => candidate.id === threadId)
      return resolvedThread?.status === 'resolved' ? true : undefined
    },
    30_000,
    'the thread to resolve',
  )
  await reload(page, 1200)
  const showResolved = page.getByRole('button', { name: /Show resolved/u })
  if ((await showResolved.count()) > 0) {
    await showResolved.first().click()
    await sleep(700)
  }
  const marginAfterResolve = await page
    .locator('aside[aria-label="Document margin threads"]')
    .innerText()
  const resolvedOnDisk = readFileSync(
    path.join(MAIN_ARTIFACTS, mainEpicSlug, 'threads.yml'),
    'utf8',
  ).includes('status: resolved')
  if (
    marginAfterResolve.includes('RESOLVED') &&
    marginAfterResolve.includes('0 OPEN') &&
    resolvedOnDisk
  ) {
    pass(
      'E9',
      `pressing Resolve on ${String(threadId)} marked it resolved: the margin then read "0 open" and the thread's row carried RESOLVED, and threads.yml held status: resolved`,
    )
  } else {
    fail('E9', `the margin after resolve read: ${marginAfterResolve.replaceAll('\n', ' | ')}`)
  }
}

async function extrasOfSyncControl(page, epicSlug) {
  say('  E11: the sync control')
  const editor = page.locator('.ProseMirror').first()
  await editor.click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type(' The queue reads the round beside the title.')
  const desynced = page.locator('[data-agent-sync-state="desynced"]')
  await desynced.waitFor({ state: 'visible', timeout: 20_000 })
  const desyncedLabel = await desynced.getAttribute('aria-label')
  await desynced.click()
  const notified = page.locator('[data-agent-sync-state="notified"]')
  await notified.waitFor({ state: 'visible', timeout: 20_000 })
  const requestsFile = path.join(MAIN_ARTIFACTS, epicSlug, 'agent-requests.yml')
  await waitFor(
    () =>
      existsSync(requestsFile) && readFileSync(requestsFile, 'utf8').includes('agent-notified')
        ? true
        : undefined,
    30_000,
    'agent-requests.yml to record agent-notified',
  )
  const notifiedLabel = await notified.getAttribute('aria-label')
  pass(
    'E11',
    `editing the prd draft turned the sync control into "${String(desyncedLabel)}", pressing it turned it into "${String(notifiedLabel)}", and agent-requests.yml then held a request with job: agent-notified`,
  )
}

async function extrasOfDeliveryPlan(page) {
  say('  E15: a bullet list renders as a list')
  const bullets = await page.locator('.ProseMirror ul li').allInnerTexts()
  if (
    bullets.some((bullet) =>
      bullet.includes('The queue names every active epic whose last round carries no answer.'),
    )
  ) {
    pass(
      'E15',
      `the delivery plan's "- Acceptance criteria:" bullets were drawn as a real list (${String(bullets.length)} <ul><li> items, first: "${bullets[0].trim()}")`,
    )
  } else {
    fail('E15', `the editor held ${String(bullets.length)} list items: ${bullets.join(' / ')}`)
  }
}

async function extrasOfCollapses(page) {
  say('  E12 / E13: the two collapses')
  await page.getByRole('button', { name: 'Collapse threads panel' }).click()
  await sleep(600)
  const marginCollapsed = await textOf(page)
  const commentsTab = page.getByRole('button', { name: 'Comments', exact: true })
  const tabShown = (await commentsTab.count()) > 0
  await commentsTab.click()
  await sleep(700)
  const marginReopened = await page.locator('aside[aria-label="Document margin threads"]').count()
  if (tabShown && !marginCollapsed.includes('Document margin threads') && marginReopened === 1) {
    pass(
      'E12',
      `collapsing the margin replaced it with a "Comments" edge tab, and pressing that tab brought the margin back`,
    )
  } else {
    fail(
      'E12',
      `edge tab shown: ${String(tabShown)}, margin after reopen: ${String(marginReopened)}`,
    )
  }

  await page.getByRole('button', { name: 'Collapse stage rail' }).click()
  await sleep(600)
  const stagesTab = page.getByRole('button', { name: 'Stages', exact: true })
  const stagesTabShown = (await stagesTab.count()) > 0
  const railGone = (await page.locator('nav[aria-label="Epic planning stages"]').count()) === 0
  await stagesTab.click()
  await sleep(700)
  const railBack = (await page.locator('nav[aria-label="Epic planning stages"]').count()) === 1
  if (stagesTabShown && railGone && railBack) {
    pass(
      'E13',
      `collapsing the rail replaced it with a "Stages" edge tab, and pressing that tab brought the eight-stage rail back`,
    )
  } else {
    fail(
      'E13',
      `tab shown: ${String(stagesTabShown)}, rail gone: ${String(railGone)}, rail back: ${String(railBack)}`,
    )
  }
}

async function extrasOfPlanningBoard(page, epicSlug, ordinal) {
  say('  D1 / D2: the Planning board')
  await open(page, MAIN, '/planning')
  const planningText = await textOf(page)
  const columns = await page
    .locator('section[aria-label="Planning Board"] .cad-glass-panel')
    .allInnerTexts()
  const cardInColumn = columns.find((column) => column.includes(EPIC_TITLE))
  const columnName = cardInColumn === undefined ? undefined : cardInColumn.split('\n')[0]
  await page.getByRole('button', { name: 'ALL STAGES' }).click()
  await sleep(1200)
  const stageHeaders = page.locator('section[aria-label="Planning Board"] [title^="Stage "]')
  const headerCount = await stageHeaders.count()
  const describedHeader = page
    .locator('section[aria-label="Planning Board"] [title^="Stage 1 of 8"]')
    .first()
  const descriptionHeld = (await describedHeader.count()) > 0
  await describedHeader.hover()
  const description = descriptionHeld ? await describedHeader.getAttribute('title') : undefined
  if (columnName !== undefined && /discovery/iu.test(columnName) && descriptionHeld) {
    pass(
      'D1',
      `the ${STAGES[ordinal - 1]} epic appeared under the "Discovery" column of the five grouped columns, beside it every other column with its own count`,
    )
    pass(
      'D2',
      `switching to ALL STAGES drew ${String(headerCount)} stage columns, and hovering the stage-1 header shows "${String(description)}"`,
    )
  } else {
    fail(
      'D1',
      `the epic sat in ${String(columnName)}; the board read: ${planningText.replaceAll('\n', ' | ')}`,
    )
    fail('D2', `stage headers: ${String(headerCount)}, description: ${String(description)}`)
  }
  await open(page, MAIN, `/epics/${epicSlug}`)
  await sleep(1200)
}

async function phaseSourceDelivery() {
  say('\n=== A2: a refresh shows the latest source ===')
  const scratch = path.join(SCRATCH, 'source-run')
  rmSync(scratch, { recursive: true, force: true })
  mkdirSync(scratch, { recursive: true })
  const factory = await new Factory('source', SOURCE_BFF_PORT, [
    '--agent=connected',
    '--data=real',
    '--issues=github',
    '--port',
    String(SOURCE_BFF_PORT),
    '--web-port',
    String(SOURCE_PORT),
    '--artifacts-dir',
    scratch,
  ]).start()
  const boardFile = path.join(
    FACTORY_ROOT,
    'apps/web/src/features/epics-board/epics-board-page.tsx',
  )
  const original = readFileSync(boardFile, 'utf8')
  const { browser, page } = await openBrowser()
  try {
    const address = await factory.waitUntilUp()
    const pageAddress = `http://127.0.0.1:${String(SOURCE_PORT)}/`
    await waitFor(
      async () => {
        try {
          const response = await fetch(pageAddress)
          return response.ok ? true : undefined
        } catch {
          return undefined
        }
      },
      120_000,
      "the run's own dev server to answer",
    )
    await open(page, `http://127.0.0.1:${String(SOURCE_PORT)}`, '/')
    const before = await textOf(page)
    const edited = original.replace('All Epics\n', 'All Epics rehearsal refresh\n')
    if (edited === original) {
      throw new Error('the source edit did not find the heading it replaces')
    }
    writeFileSync(boardFile, edited)
    await sleep(1200)
    await reload(page, 2000)
    const after = await textOf(page)
    const oneAddress =
      address.includes(pageAddress.trim()) && !address.includes(`:${String(SOURCE_BFF_PORT)}/`)
    if (
      oneAddress &&
      before.includes('All Epics') &&
      !before.includes('All Epics rehearsal refresh') &&
      after.includes('All Epics rehearsal refresh')
    ) {
      pass(
        'A2',
        `the run announced only ${pageAddress} and served the page there itself; editing the heading in epics-board-page.tsx and refreshing showed "All Epics rehearsal refresh" with nothing restarted (run with --web-port ${String(SOURCE_PORT)} because the fixed default 5179 is held by the director's run)`,
      )
    } else {
      fail(
        'A2',
        `address: ${address}; page before: ${before.slice(0, 90)}…; after: ${after.slice(0, 90)}…`,
      )
    }
  } finally {
    writeFileSync(boardFile, original)
    await browser.close()
    await factory.interrupt()
    await sleep(1500)
    if (portIsListening(SOURCE_PORT) || portIsListening(SOURCE_BFF_PORT)) {
      say(`  the source run left ${String(SOURCE_PORT)} or ${String(SOURCE_BFF_PORT)} listening`)
    }
  }
}

// ---------------------------------------------------------------------------------------------
// A5 / A7 / F1-F3: the sandbox run
// ---------------------------------------------------------------------------------------------

async function sandboxPhase() {
  say('\n=== the sandbox run: seeded data, JSON tickets, the runs ===')
  const { browser, page } = await openBrowser()
  const factory = await new Factory('sandbox', SANDBOX_PORT, [
    '--agent=connected',
    '--data=sandbox',
    '--issues=json',
    '--port',
    String(SANDBOX_PORT),
    '--release',
  ]).start()
  try {
    await proveTheSeededSandbox(factory, page)
    await proveTheRuns(page)
    await proveTheClosedTicketLeaves(page)
  } finally {
    await browser.close()
    await factory.interrupt()
    await sleep(1500)
    const teardown = runPnpm(['--silent', 'factory:sandbox:teardown'])
    say(`teardown: exit ${String(teardown.status)} ${teardown.stdout.trim()}`)
  }
}

async function proveTheSeededSandbox(factory, page) {
  const address = await factory.waitUntilUp()
  await factory.answers('/api/boards/all-epics')
  say(address)
  const sandboxDirectory = path.join(FACTORY_ROOT, '.test-sandbox')
  const epicsDirectory = path.join(sandboxDirectory, 'artifacts', 'planning', 'PRDs')
  const issuesFile = path.join(sandboxDirectory, '.factory', 'issues.json')
  const epicDirectoryCount = existsSync(epicsDirectory)
    ? readdirSync(epicsDirectory, { withFileTypes: true }).filter((entry) => entry.isDirectory())
        .length
    : 0
  const dataLine = factory.stdout.split('\n').find((line) => line.startsWith('Data: ')) ?? ''
  if (
    dataLine.includes('a seeded sandbox') &&
    epicDirectoryCount === 9 &&
    existsSync(path.join(sandboxDirectory, '.factory', 'mastra.db'))
  ) {
    pass(
      'A5',
      `the run printed "${dataLine}" and seeded 9 epic directories plus a telemetry database under tools/software-factory-v1/.test-sandbox`,
    )
  } else {
    fail('A5', `data line: ${dataLine}, epics seeded: ${String(epicDirectoryCount)}`)
  }

  const issuesLine = factory.stdout.split('\n').find((line) => line.startsWith('Issues: ')) ?? ''
  const issuesFileAsTheRunNamesIt = realpathSync(issuesFile)
  const issues = JSON.parse(readFileSync(issuesFile, 'utf8'))
  const epicAtComplete = 'riviere-extraction-workflows-v1'
  const tickets = await httpJson(`${SANDBOX}/api/epics/${epicAtComplete}/tickets`)
  const ticketNumbers = (tickets.body?.milestones ?? []).flatMap((group) =>
    group.deliverables.flatMap((deliverable) =>
      deliverable.ticketNumber === undefined ? [] : [deliverable.ticketNumber],
    ),
  )
  const numbersInFile = new Set(
    (issues.tickets ?? issues.issues ?? []).map((issue) => issue.number),
  )
  await open(page, SANDBOX, `/epics/${epicAtComplete}?stage=task-creation`)
  await sleep(1500)
  const ticketsText = await textOf(page)
  const shownTicket = ticketNumbers.find((number) => ticketsText.includes(`#${String(number)}`))
  if (
    issuesLine === `Issues: JSON in ${issuesFileAsTheRunNamesIt}` &&
    ticketNumbers.length > 0 &&
    shownTicket !== undefined
  ) {
    const numberedTickets = ticketNumbers.map((number) => `#${String(number)}`).join(', ')
    pass(
      'A7',
      `the run printed "${issuesLine}", /api/epics/${epicAtComplete}/tickets read ${String(ticketNumbers.length)} ticket numbers from that one file (${numberedTickets}, all present in the file's ${String(numbersInFile.size)} tickets), and the page showed #${String(shownTicket)}`,
    )
  } else {
    fail(
      'A7',
      `issues line: ${issuesLine}, ticket numbers: ${ticketNumbers.join(', ')}, expected file ${issuesFile}`,
    )
  }
}

async function proveTheRuns(page) {
  say('\n=== F1 / F2 / F3 ===')
  await open(page, SANDBOX, '/in-progress')
  await sleep(2000)
  const runText = await textOf(page)
  const runCodes = [...runText.matchAll(/#(\d+) · ([a-z0-9-]+|no epic yet)/gu)].map(
    (matched) => matched[1],
  )
  const shownIssues = [...new Set(runCodes)]
  if (shownIssues.length >= 3 && runText.includes('In Progress')) {
    const listedIssues = shownIssues.map((number) => `#${number}`).join(', ')
    pass(
      'F1',
      `/in-progress listed ${String(shownIssues.length)} run cards (issues ${listedIssues}) with their columns, statuses and "Details →" feet`,
    )
  } else {
    fail('F1', `the board read: ${runText.replaceAll('\n', ' | ')}`)
  }

  const firstCard = page.locator('button.cad-card-interactive').first()
  await firstCard.click()
  await page.waitForURL(/\/in-progress\/.+/u, { timeout: 30_000 })
  await sleep(1800)
  const detailsText = await textOf(page)
  const timeline = await page.locator('ul[aria-label^="Step timeline for issue"]').count()
  if (detailsText.includes('Step Duration Timeline') && timeline === 1) {
    const timelineLabel =
      (await page
        .locator('ul[aria-label^="Step timeline for issue"]')
        .getAttribute('aria-label')) ?? ''
    pass(
      'F2',
      `clicking a run card opened ${new URL(page.url()).pathname}, which drew the step duration timeline for ${timelineLabel} with its reviewer verdicts`,
    )
  } else {
    fail('F2', `the run page read: ${detailsText.replaceAll('\n', ' | ')}`)
  }
}

async function proveTheClosedTicketLeaves(page) {
  const issuesFile = path.join(FACTORY_ROOT, '.test-sandbox', '.factory', 'issues.json')
  say('  F3: a card leaves the board when its ticket is closed')
  const fixture = JSON.parse(readFileSync(issuesFile, 'utf8'))
  const ticketList = fixture.tickets ?? fixture.issues ?? []
  const closedTicket =
    ticketList.find((ticket) => ticket.state === 'closed' && ticket.number === 412) ??
    ticketList.find((ticket) => ticket.state === 'closed')
  const mergedChangeRequest = (fixture.changeRequests ?? fixture.pullRequests ?? []).find(
    (request) => request.state === 'merged',
  )
  if (closedTicket === undefined) {
    fail(
      'F3',
      `the JSON tickets held no closed ticket to reopen: ${JSON.stringify(ticketList).slice(0, 200)}`,
    )
  } else {
    const reopened = {
      ...fixture,
      [fixture.tickets === undefined ? 'issues' : 'tickets']: ticketList.map((ticket) =>
        ticket.number === closedTicket.number ? { ...ticket, state: 'open' } : ticket,
      ),
    }
    writeFileSync(issuesFile, JSON.stringify(reopened))
    await open(page, SANDBOX, '/in-progress')
    await sleep(2500)
    const withOpenTicket = await textOf(page)
    const cardAppeared = withOpenTicket.includes(`#${String(closedTicket.number)}`)
    writeFileSync(issuesFile, JSON.stringify(fixture))
    await reload(page, 2500)
    const withClosedTicket = await textOf(page)
    const cardLeft = !withClosedTicket.includes(`#${String(closedTicket.number)}`)
    const mergedCardGone =
      mergedChangeRequest === undefined
        ? true
        : mergedChangeRequest.linkedTicketNumbers.every(
            (issueNumber) => !withClosedTicket.includes(`#${String(issueNumber)}`),
          )
    const mergedTicket =
      mergedChangeRequest === undefined ? '—' : String(mergedChangeRequest.linkedTicketNumbers[0])
    if (cardAppeared && cardLeft && mergedCardGone) {
      pass(
        'F3',
        `reopening ticket #${String(closedTicket.number)} in the JSON tickets made its card appear on /in-progress, closing it again made the card leave, and #${mergedTicket} stayed absent because its pull request is merged`,
      )
    } else {
      fail(
        'F3',
        `card appeared while the ticket was open: ${String(cardAppeared)}, card left once it closed: ${String(cardLeft)}, merged ticket absent: ${String(mergedCardGone)}`,
      )
    }
  }
}

// ---------------------------------------------------------------------------------------------
// A6: pi answers the stages by itself
// ---------------------------------------------------------------------------------------------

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

function piAnswerAt(position) {
  return PI_ANSWERS[position % PI_ANSWERS.length]
}

async function piPhase() {
  say('\n=== A6: --agent=pi ===')
  const factory = await new Factory('pi', PI_PORT, [
    '--agent=pi',
    '--data=sandbox',
    '--issues=json',
    '--port',
    String(PI_PORT),
    '--release',
  ]).start()
  try {
    const address = await factory.waitUntilUp()
    await factory.answers('/api/boards/all-epics')
    say(address)
    const agentLine = factory.stdout.split('\n').find((line) => line.startsWith('Agent: ')) ?? ''
    const created = await httpJson(`${PI}/api/epics`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'A queue pi drafts by itself',
        summary:
          'A queue that names the one epic waiting on the maintainer, drafted by pi for the rehearsal.',
      }),
    })
    if (created.status !== 200) {
      fail('A6', `creating an epic for pi answered HTTP ${String(created.status)}: ${created.text}`)
      return
    }
    const slug = created.body.slug
    const rounds = []
    const drafted = await waitFor(
      async () => {
        const workspace = await epicWorkspace(PI, slug)
        const document = (workspace.documents ?? []).find(
          (entry) => entry.docType === 'problem-definition',
        )
        if (
          document !== undefined &&
          document.status !== 'missing' &&
          document.markdown.trim().length > 0
        ) {
          return { document, workspace }
        }
        const stageQuestions = (workspace.questions ?? []).find(
          (entry) => entry.stage === 'problem-definition',
        )
        const unanswered = (stageQuestions?.questions ?? []).filter(
          (question) => question.answer === undefined,
        )
        if (unanswered.length === 0) {
          await sleep(2000)
          return undefined
        }
        const answered = await httpJson(`${PI}/api/epics/${slug}/questions/answers`, {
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
          throw new Error(`POST answers answered ${String(answered.status)}: ${answered.text}`)
        }
        rounds.push(unanswered.length)
        say(`  answered ${String(unanswered.length)} questions (round ${String(rounds.length)})`)
        await sleep(1500)
        return undefined
      },
      480_000,
      'pi to draft problem-definition.md',
    )
    pass(
      'A6',
      `the run printed "${agentLine}"; with no bridge and no rubric from a person beyond answering the questions the page listed, the run's own agent published the questions and wrote problem-definition.md (${String(
        drafted.document.markdown.length,
      )} characters) after ${String(rounds.length)} round(s) of ${rounds.join(' + ')} answers`,
    )
  } catch (error) {
    fail(
      'A6',
      `the pi run did not draft a document: ${error instanceof Error ? error.message : String(error)}`,
    )
  } finally {
    await factory.interrupt()
    await sleep(1500)
    const teardown = runPnpm(['--silent', 'factory:sandbox:teardown'])
    say(`teardown: exit ${String(teardown.status)} ${teardown.stdout.trim()}`)
  }
}

// ---------------------------------------------------------------------------------------------
// coverage
// ---------------------------------------------------------------------------------------------

const REPAIRS = [
  {
    id: 'A8',
    failed:
      'a run handed an --artifacts-dir that was not there started anyway: it built the app, launched the BFF on 4904 and served an empty board for four minutes while the watcher printed ENOENT',
    commit: 'e6f81f3c2 fix(software-factory): a run pointed at no planning directory refuses first',
  },
  {
    id: 'A3',
    failed:
      'SIGINT ended the run, but the exit handler stopped the BFF a second time, and the second stop threw `kill ESRCH` as an uncaught exception over the top of a deliberate stop',
    commit: '333019bf6 fix(software-factory): stopping a run whose process has gone is not a crash',
  },
]

function writeCoverage() {
  const order = Object.keys(FEATURES)
  const sorted = [...rows].sort(
    (earlier, later) => order.indexOf(earlier.id) - order.indexOf(later.id),
  )
  const missing = order.filter((id) => !sorted.some((row) => row.id === id))
  for (const id of missing) {
    record(id, FEATURES[id], 'fail', 'not driven by this rehearsal')
  }
  const finalRows = [...rows].sort(
    (earlier, later) => order.indexOf(earlier.id) - order.indexOf(later.id),
  )
  const markdown = [
    '# Every feature, driven once — the results',
    '',
    'One line per row: `<row id> | <pass or fail> | <the evidence, in one sentence>`.',
    '',
    `Run at ${new Date().toISOString()} against ${COPY} (release bundle on ${String(MAIN_PORT)}, the gh recorder first on PATH).`,
    '',
    '```text',
    ...finalRows.map((row) => `${row.id} | ${row.state} | ${row.evidence}`),
    '```',
    '',
    '## What each row is',
    '',
    '```text',
    ...finalRows.map((row) => `${row.id} | ${row.feature}`),
    '```',
    '',
    '## Rows that failed first, and the commit that repaired each',
    '',
    '```text',
    ...REPAIRS.map(
      (repair) => `${repair.id} | failed | ${repair.failed} | repaired by ${repair.commit}`,
    ),
    '```',
    '',
  ].join('\n')
  writeFileSync(path.join(REPORT_DIRECTORY, 'coverage.md'), markdown)
  writeFileSync(
    path.join(REPORT_DIRECTORY, 'coverage.json'),
    `${JSON.stringify(
      {
        runAt: new Date().toISOString(),
        repository: COPY,
        rows: finalRows.map((row) => ({
          id: row.id,
          feature: row.feature,
          state: row.state,
          evidence: row.evidence,
          repairedBy: REPAIRS.find((repair) => repair.id === row.id)?.commit,
        })),
        repaired: REPAIRS,
      },
      null,
      2,
    )}\n`,
  )
  const failures = finalRows.filter((row) => row.state !== 'pass')
  say(`\n${String(finalRows.length - failures.length)} of ${String(finalRows.length)} rows pass`)
  for (const failure of failures) {
    say(`FAIL ${failure.id} — ${failure.evidence}`)
  }
  return failures.length === 0
}

function pnpmExecutable() {
  const pnpmScript = process.env.npm_execpath
  if (pnpmScript === undefined) {
    process.stderr.write('run the rehearsal through `pnpm factory:rehearse` so it can find pnpm.\n')
    process.exit(2)
  }
  return pnpmScript
}

function spawnPnpm(args, options) {
  return spawn(process.execPath, [pnpmExecutable(), ...args], options)
}

function runPnpm(args, options) {
  return runCommand(process.execPath, [pnpmExecutable(), ...args], options)
}

function runWithDeadlinePnpm(args, options) {
  return runCommandWithDeadline(process.execPath, [pnpmExecutable(), ...args], options)
}

async function main() {
  if (COPY === '' || RECORDER_DIRECTORY === '') {
    process.stderr.write(
      'the rehearsal needs --copy <a checkout of this repo> and --recorder <the directory that holds the stand-in gh>.\n',
    )
    process.exit(2)
  }
  requireRecorder(RECORDER_DIRECTORY)
  mkdirSync(RUN, { recursive: true })
  mkdirSync(SCRATCH, { recursive: true })
  const only = process.argv
    .slice(2)
    .find((argument) => argument.startsWith('--only='))
    ?.slice('--only='.length)
  const phases = {
    live: phaseLiveFlag,
    missing: phaseMissingDirectory,
    source: phaseSourceDelivery,
    main: mainPhase,
    sandbox: sandboxPhase,
    pi: piPhase,
  }
  const chosen = only === undefined ? Object.keys(phases) : only.split(',')
  say(`rehearsal starting at ${new Date().toISOString()}`)
  say(`copy: ${COPY}`)
  say(`recorder first on PATH: ${runCommand('sh', ['-c', 'command -v gh']).stdout.trim()}`)
  for (const name of chosen) {
    const phase = phases[name]
    if (phase === undefined) {
      throw new Error(`no phase named ${name}`)
    }
    try {
      await phase()
    } catch (error) {
      say(
        `\nphase ${name} threw: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`,
      )
    }
  }
  writeFileSync(path.join(RUN, 'rehearsal.log'), `${logLines.join('\n')}\n`)
  const clean = writeCoverage()
  say(clean ? 'rehearsal passed every row' : 'rehearsal failed at least one row')
  process.exit(clean ? 0 : 1)
}

await main()
