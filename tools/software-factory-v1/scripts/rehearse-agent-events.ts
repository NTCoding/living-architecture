import { existsSync, readFileSync } from 'node:fs'
import { waitFor } from './rehearse-processes'

/**
 * Every look the scripted agent takes, as the one line it writes about that look. The union is closed,
 * so a look the rehearsal does not read cannot be waited for by mistake.
 * @riviere-role external-client-model
 */
export type RehearsalAgentEvent =
  | {
      readonly kind: 'prompt'
      readonly prompt: string
      readonly answerFile: string
    }
  | {
      readonly kind: 'holding'
      readonly prompt: string
      readonly answerFile: string
    }
  | { readonly kind: 'answered' }
  | { readonly kind: 'handed in' }
  | { readonly kind: 'refused' }
  | { readonly kind: 'released' }
  | { readonly kind: 'stopped' }
  | { readonly kind: 'gave up' }
  | { readonly kind: 'agent started' }
  | { readonly kind: 'agent failed' }

/** @riviere-role external-client-model */
export type RehearsalAgentPrompt = Extract<RehearsalAgentEvent, { kind: 'prompt' }>

/** @riviere-role external-client-model */
export type RehearsalAgentHolding = Extract<RehearsalAgentEvent, { kind: 'holding' }>

/** @riviere-role external-client-model */
export type RehearsalAgentAnswered = Extract<RehearsalAgentEvent, { kind: 'answered' }>

/** @riviere-role external-client-model */
export type RehearsalAgentHandedIn = Extract<RehearsalAgentEvent, { kind: 'handed in' }>

const OTHER_KINDS = [
  'answered',
  'handed in',
  'refused',
  'released',
  'stopped',
  'gave up',
  'agent started',
  'agent failed',
] as const

/**
 * An events line that is not a look the agent writes, which means the two sides of the file no longer
 * agree about what a look is.
 * @riviere-role cli-error
 */
export class UnreadableAgentEvent extends Error {
  constructor(eventsFile: string, line: string) {
    super(`The line "${line}" in ${eventsFile} is not a look the scripted agent writes.`)
    this.name = 'UnreadableAgentEvent'
  }
}

/**
 * The looks the scripted agent has taken, read from the file it appends to. The cursor makes each look
 * readable once, so a wait for the next prompt cannot be satisfied by an earlier one.
 * @riviere-role main
 */
export class AgentLog {
  readonly #eventsFile: string
  #cursor = 0
  #entries: readonly RehearsalAgentEvent[] = []

  constructor(eventsFile: string) {
    this.#eventsFile = eventsFile
  }

  async prompt(timeoutMs = 90_000): Promise<RehearsalAgentPrompt> {
    return this.#next(isPrompt, timeoutMs, 'the agent to print a prompt')
  }

  async handedIn(timeoutMs = 90_000): Promise<RehearsalAgentHandedIn> {
    return this.#next(isHandedIn, timeoutMs, 'the agent to hand in an answer')
  }

  async holding(timeoutMs = 120_000): Promise<RehearsalAgentHolding> {
    return this.#next(isHolding, timeoutMs, 'the agent to hold a prompt')
  }

  async answered(timeoutMs = 90_000): Promise<RehearsalAgentAnswered> {
    return this.#next(isAnswered, timeoutMs, 'the agent to write an answer')
  }

  async #next<Wanted extends RehearsalAgentEvent>(
    wanted: (event: RehearsalAgentEvent) => event is Wanted,
    timeoutMs: number,
    waited: string,
  ): Promise<Wanted> {
    return waitFor(() => this.#lookIn(wanted), timeoutMs, waited)
  }

  #lookIn<Wanted extends RehearsalAgentEvent>(
    wanted: (event: RehearsalAgentEvent) => event is Wanted,
  ): Wanted | undefined {
    this.#load()
    for (;;) {
      const entry = this.#entries[this.#cursor]
      if (entry === undefined) {
        return undefined
      }
      this.#cursor += 1
      if (wanted(entry)) {
        return entry
      }
    }
  }

  #load(): void {
    if (!existsSync(this.#eventsFile)) {
      return
    }
    this.#entries = readFileSync(this.#eventsFile, 'utf8')
      .split('\n')
      .filter((line) => line.trim().length > 0)
      .map((line) => agentEventIn(line, this.#eventsFile))
  }
}

function isPrompt(event: RehearsalAgentEvent): event is RehearsalAgentPrompt {
  return event.kind === 'prompt'
}

function isHolding(event: RehearsalAgentEvent): event is RehearsalAgentHolding {
  return event.kind === 'holding'
}

function isHandedIn(event: RehearsalAgentEvent): event is RehearsalAgentHandedIn {
  return event.kind === 'handed in'
}

function isAnswered(event: RehearsalAgentEvent): event is RehearsalAgentAnswered {
  return event.kind === 'answered'
}

/**
 * One line of the agent's events file, read as the look it says it is. Only the two looks that carry a
 * prompt and an answer file are read as those; every other look says nothing the rehearsal reads.
 * @riviere-role external-client-service
 */
function agentEventIn(line: string, eventsFile: string): RehearsalAgentEvent {
  const written = writtenIn(line, eventsFile)
  const kind = written.get('kind')
  if (kind === 'prompt' || kind === 'holding') {
    return {
      kind,
      prompt: textIn(written, 'prompt', eventsFile),
      answerFile: textIn(written, 'answerFile', eventsFile),
    }
  }
  const other = OTHER_KINDS.find((candidate) => candidate === kind)
  if (other !== undefined) {
    return { kind: other }
  }
  throw new UnreadableAgentEvent(eventsFile, line)
}

function writtenIn(line: string, eventsFile: string): ReadonlyMap<string, unknown> {
  const written = jsonOrUndefined(line)
  if (written === undefined) {
    throw new UnreadableAgentEvent(eventsFile, line)
  }
  return written
}

function jsonOrUndefined(line: string): ReadonlyMap<string, unknown> | undefined {
  const parsed: unknown = parseJson(line)
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return undefined
  }
  return new Map<string, unknown>(Object.entries(parsed))
}

function parseJson(line: string): unknown {
  try {
    return JSON.parse(line)
  } catch {
    return undefined
  }
}

function textIn(written: ReadonlyMap<string, unknown>, member: string, eventsFile: string): string {
  const value = written.get(member)
  if (typeof value !== 'string') {
    throw new UnreadableAgentEvent(eventsFile, `a look without ${member}`)
  }
  return value
}
