import process from 'node:process'

/**
 * Every row the rehearsal drives, in the order the tally lists them. The list is closed: a row that
 * is not here cannot be recorded, so a mistyped id fails to compile instead of passing silently.
 * @riviere-role cli-option
 */
export const REHEARSAL_ROW_IDS = [
  'A1',
  'A2',
  'A3',
  'A4',
  'A5',
  'A6',
  'A7',
  'A8',
  'B1',
  'B2',
  'B3',
  'B4',
  'B5',
  'B6',
  'B7',
  'C1',
  'C2',
  'C3',
  'C4',
  'D1',
  'D2',
  'E1',
  'E2',
  'E3',
  'E4',
  'E5',
  'E6',
  'E7',
  'E8',
  'E9',
  'E10',
  'E11',
  'E12',
  'E13',
  'E14',
  'E15',
  'E16',
  'E17',
  'F1',
  'F2',
  'F3',
  'G1',
  'H1',
] as const

/** @riviere-role cli-option */
export type RehearsalRowId = (typeof REHEARSAL_ROW_IDS)[number]

/**
 * The feature each row stands for, said as the command or the page a person meets. A tally without
 * this cannot be read by anyone who was not watching the run.
 * @riviere-role cli-option
 */
export const FEATURES: Readonly<Record<RehearsalRowId, string>> = {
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
  B7: 'The top of the page says whether the planning agent is connected',
  C1: 'All epics paints from the folder',
  C2: 'New Epic creates an epic and opens it',
  C3: 'A card opens its epic',
  C4: 'An empty board explains itself',
  D1: 'Planning shows every epic in its column',
  D2: 'Planning shows one column for each stage',
  E1: 'The rail shows the eight stages in order',
  E2: 'The questions card takes four answers and sends them',
  E3: 'The follow-up card takes two answers',
  E4: 'The draft appears and can be edited',
  E5: 'Approve moves the stage on',
  E6: 'Selecting text starts a comment',
  E7: 'The comment appears in the margin',
  E8: 'The agent replies to a comment (task 53)',
  E9: 'A comment resolves',
  E10: 'The person replies in a thread',
  E11: 'A person sends their edits to the agent',
  E12: 'The comments close and open again',
  E13: 'The list of stages closes and opens again',
  E14: 'The document shows its contents (task 52)',
  E15: 'A bullet list renders as a list (task 52)',
  E16: 'Ticket creation opens one ticket for each deliverable',
  E17: 'Planning complete shows a summary instead of a document',
  F1: 'In progress lists the tickets',
  F2: 'A ticket opens its details',
  F3: 'A card leaves the board when its ticket closes or its PR merges',
  G1: 'Shipped lists archived epics',
  H1: 'Inbox lists what is waiting; its type filter narrows the list',
}

/**
 * Whether the row passed. A row is only ever one of these two, so a tally cannot record "unknown" and
 * a row that was never driven is reported as the failure it is.
 * @riviere-role cli-option
 */
export type RehearsalRowState = 'pass' | 'fail'

/** @riviere-role cli-option */
export interface RehearsalRow {
  readonly id: RehearsalRowId
  readonly feature: string
  readonly state: RehearsalRowState
  readonly evidence: string
}

/**
 * The rows driven so far. A row recorded again replaces its evidence and keeps its place, because a
 * later drive of the same row is the one whose evidence a reader should see.
 * @riviere-role main
 */
export class RehearsalRows {
  readonly #recorded: RehearsalRow[] = []

  record(id: RehearsalRowId, state: RehearsalRowState, evidence: string): void {
    const existingIndex = this.#recorded.findIndex((row) => row.id === id)
    if (existingIndex === -1) {
      this.#recorded.push({ id, feature: FEATURES[id], state, evidence })
      return
    }
    const existing = this.#recorded[existingIndex]
    if (existing !== undefined) {
      this.#recorded[existingIndex] = { ...existing, state, evidence }
    }
  }

  pass(id: RehearsalRowId, evidence: string): void {
    this.record(id, 'pass', evidence)
  }

  fail(id: RehearsalRowId, evidence: string): void {
    this.record(id, 'fail', evidence)
  }

  has(id: RehearsalRowId): boolean {
    return this.#recorded.some((row) => row.id === id)
  }

  recorded(): readonly RehearsalRow[] {
    return this.#recorded
  }
}

/**
 * Everything the rehearsal says as it runs, kept in the order it said it so the log a run leaves
 * behind is the log a person watched.
 * @riviere-role main
 */
export class RehearsalLog {
  readonly #lines: string[] = []

  say(line: string): void {
    this.#lines.push(line)
    process.stdout.write(`${line}\n`)
  }

  written(): string {
    return `${this.#lines.join('\n')}\n`
  }
}
