import { spawn } from 'node:child_process'
import type { StageAnswering } from './model-stage-writing'

const MAXIMUM_ANSWER_BYTES = 1_048_576
const ANSWER_FENCE = '```'
const WHOLE_DOCUMENT_IN_A_FENCE = /^```(?:markdown|md)?\n([\s\S]*)\n```$/u
const STAGE_QUESTION_CLI_VARIABLE = 'FACTORY_STAGE_QUESTION_CLI'
const STAGE_QUESTION_CLI_ARGS_VARIABLE = 'FACTORY_STAGE_QUESTION_CLI_ARGS'
const ASKING_TIME_BUDGET_SECONDS = 600

export interface StageQuestionCli {
  readonly command: string
  readonly args: readonly string[]
  readonly timeoutSeconds: number
}

type CliRun =
  | { readonly ran: true; readonly output: string }
  | { readonly ran: false; readonly reason: string }

export class StageQuestionCliNotConfigured extends Error {
  constructor() {
    super(`No ${STAGE_QUESTION_CLI_VARIABLE} is set, so this run has no assistant to ask.`)
    this.name = 'StageQuestionCliNotConfigured'
  }
}

export class StageQuestionCliArgsUnreadable extends Error {
  constructor(args: string) {
    super(`The stage question CLI args must be a JSON array of strings, and this is not: ${args}`)
    this.name = 'StageQuestionCliArgsUnreadable'
  }
}

export class StageQuestionCliFailed extends Error {
  constructor(command: string, reason: string) {
    super(`The stage question CLI "${command}" did not answer: ${reason}`)
    this.name = 'StageQuestionCliFailed'
  }
}

export class UnreadableModelAnswer extends Error {
  constructor(answer: string) {
    super(`The model answered without a JSON object: ${answer}`)
    this.name = 'UnreadableModelAnswer'
  }
}

/**
 * The real answering: the assistant the run configured as a command and its arguments, asked once
 * per stage with the prompt on stdin. Nothing here knows which assistant it is or where its
 * credentials live, so the factory asks whichever one the person running it is signed in to. A
 * question is answered as the JSON its prompt shapes, and a draft as the markdown its prompt asks for.
 */
export function cliStageQuestionAnswering(cli: StageQuestionCli): StageAnswering {
  return {
    answerQuestions: async (prompt) => jsonAnswerOf(outputOf(cli, await runCli(cli, prompt))),
    answerDocument: async (prompt) => documentOf(outputOf(cli, await runCli(cli, prompt))),
  }
}

export function stageQuestionCliOf(
  environment: Readonly<Record<string, string | undefined>>,
): StageQuestionCli {
  return {
    command: requiredCommand(environment),
    args: argsOf(environment[STAGE_QUESTION_CLI_ARGS_VARIABLE]),
    timeoutSeconds: ASKING_TIME_BUDGET_SECONDS,
  }
}

function requiredCommand(environment: Readonly<Record<string, string | undefined>>): string {
  const command = environment[STAGE_QUESTION_CLI_VARIABLE]
  if (command === undefined || command === '') {
    throw new StageQuestionCliNotConfigured()
  }
  return command
}

function argsOf(configured: string | undefined): readonly string[] {
  if (configured === undefined || configured === '') {
    return []
  }
  const parsed = parsedArgsOf(configured)
  if (!Array.isArray(parsed) || !parsed.every((argument) => typeof argument === 'string')) {
    throw new StageQuestionCliArgsUnreadable(configured)
  }
  return parsed
}

function parsedArgsOf(configured: string): unknown {
  try {
    return JSON.parse(configured)
  } catch {
    throw new StageQuestionCliArgsUnreadable(configured)
  }
}

function outputOf(cli: StageQuestionCli, run: CliRun): string {
  if (!run.ran) {
    throw new StageQuestionCliFailed(cli.command, run.reason)
  }
  return run.output
}

function runCli(cli: StageQuestionCli, prompt: string): Promise<CliRun> {
  const timeBudget = AbortSignal.timeout(cli.timeoutSeconds * 1000)
  const child = spawn(cli.command, [...cli.args], { signal: timeBudget })
  const output = new AnswerOutput(MAXIMUM_ANSWER_BYTES)
  return new Promise<CliRun>((resolve) => {
    const settled = { current: false }
    const settle = (run: CliRun): void => {
      if (settled.current) {
        return
      }
      settled.current = true
      resolve(run)
    }
    child.stdout.on('data', (chunk: Buffer) => {
      if (output.append(chunk) === 'overflowed') {
        child.kill()
        settle({ ran: false, reason: 'the answer grew past the size the factory reads' })
      }
    })
    child.stderr.on('data', (chunk: Buffer) => {
      output.recordDiagnostic(chunk)
    })
    child.on('error', (error: Error) =>
      settle({ ran: false, reason: stoppedReasonOf(cli, timeBudget, error) }),
    )
    child.on('close', (exitCode) => settle(closeRunOf(output, exitCode)))
    child.stdin.on('error', (error: Error) => {
      output.recordDiagnostic(Buffer.from(error.message))
    })
    child.stdin.end(prompt)
  })
}

function stoppedReasonOf(cli: StageQuestionCli, timeBudget: AbortSignal, error: Error): string {
  if (timeBudget.aborted) {
    return `no answer within ${String(cli.timeoutSeconds)}s`
  }
  return error.message
}

function closeRunOf(output: AnswerOutput, exitCode: number | null): CliRun {
  if (exitCode !== 0) {
    return { ran: false, reason: `exit code ${String(exitCode)}: ${output.diagnostics()}` }
  }
  return { ran: true, output: output.text() }
}

class AnswerOutput {
  private readonly chunks: Buffer[] = []
  private readonly diagnosticChunks: Buffer[] = []
  private bytes = 0

  constructor(private readonly maximumBytes: number) {}

  append(chunk: Buffer): 'appended' | 'overflowed' {
    this.bytes += chunk.length
    if (this.bytes > this.maximumBytes) {
      return 'overflowed'
    }
    this.chunks.push(chunk)
    return 'appended'
  }

  recordDiagnostic(chunk: Buffer): void {
    this.diagnosticChunks.push(chunk)
  }

  text(): string {
    return Buffer.concat(this.chunks).toString('utf8')
  }

  diagnostics(): string {
    return Buffer.concat(this.diagnosticChunks).toString('utf8').trim()
  }
}

function jsonAnswerOf(output: string): unknown {
  const candidate = answerTextOf(output)
  try {
    return JSON.parse(candidate)
  } catch {
    throw new UnreadableModelAnswer(output)
  }
}

/**
 * The document without the code fence an assistant can put around the whole of it. The code blocks
 * inside a document are part of it.
 */
function documentOf(output: string): string {
  const text = output.trim()
  const fenced = WHOLE_DOCUMENT_IN_A_FENCE.exec(text)
  return fenced === null ? text : String(fenced[1]).trim()
}

function answerTextOf(text: string): string {
  const openingFence = text.indexOf(ANSWER_FENCE)
  if (openingFence === -1) {
    return text.trim()
  }
  const firstLineEnd = text.indexOf('\n', openingFence)
  const closingFence = firstLineEnd === -1 ? -1 : text.indexOf(ANSWER_FENCE, firstLineEnd)
  if (closingFence === -1) {
    return text.trim()
  }
  return text.slice(firstLineEnd, closingFence).trim()
}
