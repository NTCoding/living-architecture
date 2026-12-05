// A scripted agent, as a person's own agent would be: it runs `pnpm --silent agent-connect` in a
// loop, reads the answer file the command printed, writes the answer that move asks for, and runs
// the command again. Nothing about it is inside the run: the only thing it shares with the factory
// is the planning directory and the two answer files.
//
// Every look is written to an events file as one JSON line, so the rehearsal can wait for a move
// instead of sleeping and can quote the command's own output as evidence.
import { appendFileSync, existsSync, rmSync, writeFileSync } from 'node:fs'
import {
  DRAFTS_BY_STAGE,
  commentRepliesFor,
  questionsFor,
  stageOf,
} from './rehearse-scripted-answers.mjs'
import path from 'node:path'
import process from 'node:process'
import { spawn } from 'node:child_process'

const ANSWER_FILE_PREFIX = 'Answer file: '
const OPENING_MARKER = 'Write the 4 questions this stage opens on, for this epic.'
const FOLLOW_UP_MARKER =
  'Write the 2 questions you still need answered before you can write the draft.'
const DRAFT_MARKER = 'Answer with the document itself, as markdown'
const DELIVERY_PLAN_MARKER =
  'Write the delivery plan this stage produces, from those answers and nothing else.'
const COMMENT_MARKER =
  'The person has written to you about it. These are the comments on it that are still open'

const argv = process.argv.slice(2)

function optionOf(flag) {
  const index = argv.indexOf(flag)
  return index === -1 ? undefined : argv[index + 1]
}

const REPOSITORY = optionOf('--repo') ?? process.env.REHEARSAL_COPY ?? ''
const ARTIFACTS_DIRECTORY = optionOf('--artifacts-dir')
const EVENTS_FILE = optionOf('--events')
const STOP_FILE = optionOf('--stop-file')
const PAUSE_FILE = optionOf('--pause-file')
const MAXIMUM_RUNS = Number(optionOf('--max-runs') ?? '200')

if (ARTIFACTS_DIRECTORY === undefined || EVENTS_FILE === undefined) {
  process.stderr.write('the rehearsal agent needs --artifacts-dir <path> and --events <path>\n')
  process.exit(2)
}

let runNumber = 0
const log = (entry) => {
  appendFileSync(EVENTS_FILE, `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`)
}

function answerFor(prompt, answerFile) {
  const stage = stageOf(prompt)
  if (prompt.includes(OPENING_MARKER)) {
    return {
      kind: 'opening questions',
      stage,
      body: JSON.stringify({ questions: questionsFor(stage, 4) }),
    }
  }
  if (prompt.includes(FOLLOW_UP_MARKER)) {
    return {
      kind: 'follow-up questions',
      stage,
      body: JSON.stringify({ questions: questionsFor(stage, 2) }),
    }
  }
  if (prompt.includes(DELIVERY_PLAN_MARKER) || prompt.includes(DRAFT_MARKER)) {
    const draft = DRAFTS_BY_STAGE[stage]
    if (draft === undefined) {
      throw new Error(`no scripted draft for ${String(stage)} at ${answerFile}`)
    }
    return { kind: 'draft', stage, body: draft }
  }
  if (prompt.includes(COMMENT_MARKER)) {
    return { kind: 'comment replies', stage, body: JSON.stringify(commentRepliesFor(prompt)) }
  }
  throw new Error(`the prompt asks for something this agent has no answer for:\n${prompt}`)
}

function answerFileIn(stdout) {
  const line = stdout.split('\n').find((candidate) => candidate.startsWith(ANSWER_FILE_PREFIX))
  return line === undefined ? undefined : line.slice(ANSWER_FILE_PREFIX.length).trim()
}

const ANSWER_FILE_SUFFIXES = ['.agent-answer.json', '.agent-answer.md']

function refusedAnswerFileIn(stdout) {
  const named = stdout
    .split('\n')
    .flatMap((line) => line.split(' '))
    .find((word) => ANSWER_FILE_SUFFIXES.some((suffix) => word.trim().endsWith(suffix)))
  if (named === undefined) {
    return undefined
  }
  const file = withoutTrailingPunctuation(named.trim())
  return existsSync(file) ? file : undefined
}

function withoutTrailingPunctuation(word) {
  const closing = new Set(['.', ',', ';', ':', ')', ']'])
  let end = word.length
  while (end > 0 && closing.has(word.charAt(end - 1))) {
    end -= 1
  }
  return word.slice(0, end)
}

async function waitUntilGone(file) {
  for (;;) {
    if (!existsSync(file)) {
      return
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 100)
    })
  }
}

function pnpmScript() {
  const script = process.env.npm_execpath
  if (script === undefined) {
    process.stderr.write(
      'run the rehearsal agent through `pnpm factory:rehearse` so it can find pnpm.\n',
    )
    process.exit(2)
  }
  return script
}

function firstLineOf(text) {
  const line = text.split('\n').find((candidate) => candidate.trim().length > 0)
  return line === undefined ? '' : line.trim()
}

function runOnce() {
  return new Promise((resolve) => {
    const startedAt = Date.now()
    const child = spawn(
      process.execPath,
      [pnpmScript(), '--silent', 'agent-connect', '--artifacts-dir', ARTIFACTS_DIRECTORY],
      {
        cwd: REPOSITORY,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    )
    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk) => {
      stdout += chunk
    })
    child.stderr.on('data', (chunk) => {
      stderr += chunk
    })
    const deadline = setTimeout(() => {
      child.kill('SIGKILL')
    }, 900_000)
    child.on('exit', (exitCode, signal) => {
      clearTimeout(deadline)
      resolve({ exitCode, signal, stdout, stderr, elapsedMs: Date.now() - startedAt })
    })
  })
}

async function main() {
  log({ kind: 'agent started', repository: REPOSITORY, artifactsDirectory: ARTIFACTS_DIRECTORY })
  for (runNumber = 1; runNumber <= MAXIMUM_RUNS; runNumber += 1) {
    if (existsSync(STOP_FILE)) {
      log({ kind: 'stopped', run: runNumber })
      return
    }
    const look = await runOnce()
    if (look.exitCode !== 0) {
      const refused = refusedAnswerFileIn(look.stdout)
      if (refused !== undefined) {
        rmSync(refused, { force: true })
      }
      log({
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
    const answerFile = answerFileIn(look.stdout)
    if (answerFile === undefined) {
      log({
        kind: 'handed in',
        run: runNumber,
        stdout: look.stdout,
        elapsedMs: look.elapsedMs,
      })
      continue
    }
    log({
      kind: 'prompt',
      run: runNumber,
      prompt: look.stdout,
      answerFile,
      elapsedMs: look.elapsedMs,
    })
    if (PAUSE_FILE !== undefined && existsSync(PAUSE_FILE)) {
      log({
        kind: 'holding',
        run: runNumber,
        prompt: look.stdout,
        answerFile,
        firstLine: firstLineOf(look.stdout),
      })
      await waitUntilGone(PAUSE_FILE)
      log({ kind: 'released', run: runNumber })
      continue
    }
    const answer = answerFor(look.stdout, answerFile)
    writeFileSync(answerFile, answer.body)
    log({
      kind: 'answered',
      run: runNumber,
      answerKind: answer.kind,
      stage: answer.stage,
      answerFile: path.basename(answerFile),
      bytes: Buffer.byteLength(answer.body),
      firstLine: firstLineOf(answer.body),
    })
  }
  log({ kind: 'gave up', runs: MAXIMUM_RUNS })
}

main().catch((error) => {
  log({ kind: 'agent failed', message: error instanceof Error ? error.message : String(error) })
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`)
  process.exitCode = 1
})
