import { spawn } from 'node:child_process'
import { appendFileSync, existsSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import { answerFileNamedIn, firstLineOf, refusedAnswerFileIn } from './rehearse-workspace'
import {
  commentRepliesFor,
  DRAFTS_BY_STAGE,
  issueFor,
  questionsFor,
  stageOf,
} from './rehearse-scripted-answers'
import { pnpmExecutableIn, sleep } from './rehearse-processes'

const REPOSITORY_FLAG = '--repo'
const ARTIFACTS_DIRECTORY_FLAG = '--artifacts-dir'
const EVENTS_FLAG = '--events'
const STOP_FILE_FLAG = '--stop-file'
const PAUSE_FILE_FLAG = '--pause-file'
const MAXIMUM_RUNS_FLAG = '--max-runs'
const REPOSITORY_VARIABLE = 'REHEARSAL_COPY'
const DEFAULT_MAXIMUM_RUNS = 200
const LOOK_TIME_BUDGET_MS = 900_000
const POLL_INTERVAL_MS = 100
const OPENING_MARKER = 'Write the 4 questions this stage opens on, for this epic.'
const FOLLOW_UP_MARKER =
  'Write the 2 questions you still need answered before you can write the draft.'
const DRAFT_MARKER = 'Answer with the document itself, as markdown'
const DELIVERY_PLAN_MARKER =
  'Write the delivery plan this stage produces, from those answers and nothing else.'
const ISSUE_MARKER = 'Write the GitHub issue for deliverable '
const COMMENT_MARKER =
  'The person has written to you about it. These are the comments on it that are still open'

/**
 * What the scripted agent was told: the checkout it runs the command in, the planning directory the
 * command reads, the file it writes its looks to, and the two files a row uses to make it wait.
 * @riviere-role cli-option
 */
export interface RehearsalAgentOptions {
  readonly repository: string | undefined
  readonly artifactsDirectory: string
  readonly eventsFile: string
  readonly stopFile: string | undefined
  readonly pauseFile: string | undefined
  readonly maximumRuns: number
}

/**
 * The answer one look is answered with: the questions a round asks, the draft a stage produces, the
 * GitHub issue of a deliverable, or the replies to the comments the prompt quotes.
 * @riviere-role external-client-model
 */
export type ScriptedAnswer =
  | {
      readonly kind: 'opening questions' | 'follow-up questions' | 'comment replies'
      readonly stage: string
      readonly body: string
    }
  | { readonly kind: 'draft' | 'issue'; readonly stage: string; readonly body: string }

/**
 * The agent was started without the two paths it cannot work without, so nothing it did could be
 * recorded and nothing it answered could be written anywhere.
 * @riviere-role cli-error
 */
export class AgentNotAskedForItsFiles extends Error {
  constructor() {
    super(`the rehearsal agent needs ${ARTIFACTS_DIRECTORY_FLAG} <path> and ${EVENTS_FLAG} <path>`)
    this.name = 'AgentNotAskedForItsFiles'
  }
}

/**
 * A stage was asked for a draft and this agent has no draft for it, which is a hole in the scripted
 * answers rather than a fault in the factory.
 * @riviere-role cli-error
 */
export class NoScriptedDraft extends Error {
  constructor(stage: string, answerFile: string) {
    super(`no scripted draft for ${stage} at ${answerFile}`)
    this.name = 'NoScriptedDraft'
  }
}

/**
 * A prompt asked for something this agent has no answer for. It names the wait, because an agent that
 * answered the wrong thing would be recorded as the factory refusing a good answer.
 * @riviere-role cli-error
 */
export class PromptNotAnsweredFor extends Error {
  constructor(prompt: string) {
    super(`the prompt asks for something this agent has no answer for:\n${prompt}`)
    this.name = 'PromptNotAnsweredFor'
  }
}

/**
 * One look of the scripted agent: the command it ran, what it printed and how long it took.
 * @riviere-role external-client-model
 */
export interface AgentCommandRun {
  readonly exitCode: number | null
  readonly signal: NodeJS.Signals | null
  readonly stdout: string
  readonly stderr: string
  readonly elapsedMs: number
}

/**
 * The agent's options, read the way the bridge reads hers: a flag, then the variable that stands in for
 * it where a harness starts the agent itself.
 * @riviere-role cli-option
 */
export function agentOptionsIn(
  argv: readonly string[],
  environment: Readonly<Record<string, string | undefined>>,
): RehearsalAgentOptions {
  const artifactsDirectory = flagValueIn(argv, ARTIFACTS_DIRECTORY_FLAG)
  const eventsFile = flagValueIn(argv, EVENTS_FLAG)
  if (artifactsDirectory === undefined || eventsFile === undefined) {
    throw new AgentNotAskedForItsFiles()
  }
  return {
    repository: flagValueIn(argv, REPOSITORY_FLAG) ?? environment[REPOSITORY_VARIABLE],
    artifactsDirectory,
    eventsFile,
    stopFile: flagValueIn(argv, STOP_FILE_FLAG),
    pauseFile: flagValueIn(argv, PAUSE_FILE_FLAG),
    maximumRuns: Number(flagValueIn(argv, MAXIMUM_RUNS_FLAG) ?? String(DEFAULT_MAXIMUM_RUNS)),
  }
}

/**
 * The answer a prompt is answered with. Every move a stage makes asks for one of five things, and each
 * of them is written in the shape the bridge that printed the prompt reads back.
 * @riviere-role external-client-service
 */
export function scriptedAnswerFor(prompt: string, answerFile: string): ScriptedAnswer {
  if (prompt.includes(ISSUE_MARKER)) {
    return { kind: 'issue', stage: stageNamedIn(prompt), body: issueFor(prompt) }
  }
  if (prompt.includes(OPENING_MARKER)) {
    return {
      kind: 'opening questions',
      stage: stageNamedIn(prompt),
      body: JSON.stringify({ questions: questionsFor(stageNamedIn(prompt), 4) }),
    }
  }
  if (prompt.includes(FOLLOW_UP_MARKER)) {
    return {
      kind: 'follow-up questions',
      stage: stageNamedIn(prompt),
      body: JSON.stringify({ questions: questionsFor(stageNamedIn(prompt), 2) }),
    }
  }
  if (prompt.includes(DELIVERY_PLAN_MARKER) || prompt.includes(DRAFT_MARKER)) {
    const stage = stageNamedIn(prompt)
    const draft = DRAFTS_BY_STAGE[stage]
    if (draft !== undefined) {
      return { kind: 'draft', stage, body: draft }
    }
    throw new NoScriptedDraft(stage, answerFile)
  }
  if (prompt.includes(COMMENT_MARKER)) {
    return {
      kind: 'comment replies',
      stage: stageNamedIn(prompt),
      body: JSON.stringify(commentRepliesFor(prompt)),
    }
  }
  throw new PromptNotAnsweredFor(prompt)
}

function stageNamedIn(prompt: string): string {
  const stage = stageOf(prompt)
  if (stage === undefined) {
    throw new PromptNotAnsweredFor(prompt)
  }
  return stage
}

/**
 * The scripted agent, as a person's own agent would be: it runs `pnpm --silent agent-connect` in a loop,
 * reads the answer file the command printed, writes the answer that move asks for, and runs the command
 * again. Nothing about it is inside the run: the only thing it shares with the factory is the planning
 * directory and the two answer files.
 * @riviere-role main
 */
export async function runRehearsalAgent(
  options: RehearsalAgentOptions,
  environment: Readonly<Record<string, string | undefined>>,
): Promise<void> {
  const write = (look: Readonly<Record<string, unknown>>): void => {
    appendFileSync(
      options.eventsFile,
      `${JSON.stringify({ at: new Date().toISOString(), ...look })}\n`,
    )
  }
  write({
    kind: 'agent started',
    repository: options.repository,
    artifactsDirectory: options.artifactsDirectory,
  })
  for (const runNumber of runNumbersTo(options.maximumRuns)) {
    if (options.stopFile !== undefined && existsSync(options.stopFile)) {
      write({ kind: 'stopped', run: runNumber })
      return
    }
    const look = await runConnectOnce(options, environment)
    if (look.exitCode !== 0) {
      const refused = refusedAnswerFileIn(look.stdout, existsSync)
      if (refused !== undefined) {
        rmSync(refused, { force: true })
      }
      write({
        kind: 'refused',
        run: runNumber,
        exitCode: look.exitCode,
        signal: look.signal,
        stdout: look.stdout,
        stderr: look.stderr,
        refusedAnswerFile: refused ?? null,
        elapsedMs: look.elapsedMs,
      })
      continue
    }
    const answerFile = answerFileNamedIn(look.stdout)
    if (answerFile === undefined) {
      write({ kind: 'handed in', run: runNumber, stdout: look.stdout, elapsedMs: look.elapsedMs })
      continue
    }
    write({
      kind: 'prompt',
      run: runNumber,
      prompt: look.stdout,
      answerFile,
      elapsedMs: look.elapsedMs,
    })
    if (options.pauseFile !== undefined && existsSync(options.pauseFile)) {
      write({
        kind: 'holding',
        run: runNumber,
        prompt: look.stdout,
        answerFile,
        firstLine: firstLineOf(look.stdout),
      })
      await waitUntilGone(options.pauseFile)
      write({ kind: 'released', run: runNumber })
      continue
    }
    const answer = scriptedAnswerFor(look.stdout, answerFile)
    writeFileSync(answerFile, answer.body)
    write({
      kind: 'answered',
      run: runNumber,
      answerKind: answer.kind,
      stage: answer.stage,
      answerFile: path.basename(answerFile),
      bytes: Buffer.byteLength(answer.body),
      firstLine: firstLineOf(answer.body),
    })
  }
  write({ kind: 'gave up', runs: options.maximumRuns })
}

function flagValueIn(argv: readonly string[], flag: string): string | undefined {
  const flagIndex = argv.indexOf(flag)
  return flagIndex === -1 ? undefined : argv[flagIndex + 1]
}

function runNumbersTo(maximumRuns: number): readonly number[] {
  return Array.from({ length: maximumRuns }, (_, position) => position + 1)
}

async function waitUntilGone(file: string): Promise<void> {
  while (existsSync(file)) {
    await sleep(POLL_INTERVAL_MS)
  }
}

function runConnectOnce(
  options: RehearsalAgentOptions,
  environment: Readonly<Record<string, string | undefined>>,
): Promise<AgentCommandRun> {
  const startedAt = Date.now()
  const child = spawn(
    process.execPath,
    [
      pnpmExecutableIn(environment),
      '--silent',
      'agent-connect',
      ARTIFACTS_DIRECTORY_FLAG,
      options.artifactsDirectory,
    ],
    { cwd: options.repository, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  const printed = { stdout: '', stderr: '' }
  child.stdout?.setEncoding('utf8')
  child.stderr?.setEncoding('utf8')
  child.stdout?.on('data', (chunk: string) => {
    printed.stdout += chunk
  })
  child.stderr?.on('data', (chunk: string) => {
    printed.stderr += chunk
  })
  return new Promise<AgentCommandRun>((resolve) => {
    const deadline = setTimeout(() => {
      child.kill('SIGKILL')
    }, LOOK_TIME_BUDGET_MS)
    child.on('exit', (exitCode, signal) => {
      clearTimeout(deadline)
      resolve({
        exitCode,
        signal,
        stdout: printed.stdout,
        stderr: printed.stderr,
        elapsedMs: Date.now() - startedAt,
      })
    })
  })
}

function isMainModule(): boolean {
  const entrypoint = process.argv[1]
  return (
    entrypoint !== undefined && import.meta.url === pathToFileURL(path.resolve(entrypoint)).href
  )
}

async function main(): Promise<void> {
  const options = agentOptionsIn(process.argv.slice(2), process.env)
  try {
    await runRehearsalAgent(options, process.env)
  } catch (error) {
    appendFileSync(
      options.eventsFile,
      `${JSON.stringify({
        at: new Date().toISOString(),
        kind: 'agent failed',
        message: error instanceof Error ? error.message : String(error),
      })}\n`,
    )
    throw error
  }
}

if (isMainModule()) {
  main().catch((error: unknown) => {
    if (error instanceof AgentNotAskedForItsFiles) {
      process.stderr.write(`${error.message}\n`)
      process.exitCode = 2
      return
    }
    process.stderr.write(
      `${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
    )
    process.exitCode = 1
  })
}
