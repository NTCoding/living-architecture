import { z } from 'zod'
import {
  IssueOrPullRequestNumber,
  PersonReply,
  PersonRequest,
  RunHistory,
} from '@living-architecture/dev-workflow-v3-domain-model'
import type { FollowRunInput, FollowRunResult, PersonReplyInput, RunWait } from './follow-run'

const SETTINGS_SCHEMA = z.object({ model: z.string(), observerModel: z.string().default('') })

type SavedRun = {
  readonly workflow: FollowRunInput['workflow']
  readonly runId: string
  readonly status: string
  readonly input: unknown
  /** What the run waits for, or null when it doesn't wait. */
  readonly waitsFor: unknown
}

/** @riviere-role command-use-case-input */
export interface ContinueRunInput {
  /** The number of the issue or the pull request that the run works on, as typed. */
  readonly number: string
  /** What the person already said, or null when they said nothing yet. */
  readonly reply: PersonReplyInput | null
  /** What the person looked at before they replied, or null for what they don't know. */
  readonly seen: { readonly runId: string | null; readonly version: string | null }
  /** Whether a stopped agent waits for words first or carries on when the person said nothing. */
  readonly askFirst: boolean
  readonly interactive: boolean
}

/** @riviere-role domain-error */
class NeverRan extends Error {
  constructor(number: number) {
    super(`The factory never ran for ${String(number)}.`)
    this.name = 'NeverRan'
  }
}

/** @riviere-role domain-error */
class NoRunWaits extends Error {
  constructor(number: number, newest: SavedRun) {
    super(
      `Nothing needs your reply on ${String(number)} because the status of the newest run ${newest.runId} is ${newest.status}.`,
    )
    this.name = 'NoRunWaits'
  }
}

/** @riviere-role domain-error */
class ProcessIsGone extends Error {
  constructor(number: number, run: SavedRun) {
    super(
      `The run ${run.runId} doesn't wait for a reply, because its process stopped before it finished. Continue it with pnpm factory resume ${String(number)}.`,
    )
    this.name = 'ProcessIsGone'
  }
}

/** @riviere-role domain-error */
class ReplyIsOutdated extends Error {
  constructor(whatChanged: string) {
    super(`${whatChanged} Look at it before you reply.`)
    this.name = 'ReplyIsOutdated'
  }
}

/**
 * Passes on what the person says to the run that waits for them and follows the run.
 *
 * @riviere-role command-use-case
 */
export class ContinueRun {
  constructor(
    private readonly listRuns: () => Promise<readonly SavedRun[]>,
    /** Null when nobody can type in this terminal. */
    private readonly askPerson: ((wait: RunWait) => Promise<PersonReplyInput | null>) | null,
    private readonly followRun: (input: FollowRunInput) => Promise<FollowRunResult>,
    /** Rejects when another command already works on the number. */
    private readonly workAlone: <Result>(
      number: number,
      work: () => Promise<Result>,
    ) => Promise<Result>,
  ) {}

  async execute(input: ContinueRunInput): Promise<FollowRunResult> {
    const number = IssueOrPullRequestNumber.parse(input.number).value()
    return await this.workAlone(number, async () => await this.continue(number, input))
  }

  private async continue(number: number, input: ContinueRunInput): Promise<FollowRunResult> {
    const run = newestRun(number, await this.listRuns())
    if (input.seen.runId !== null && input.seen.runId !== run.runId) {
      throw new ReplyIsOutdated(`The newest run for ${String(number)} is ${run.runId} now.`)
    }
    switch (run.status) {
      case 'running':
        return await this.restart(number, run, input)
      case 'suspended':
        return await this.passOn(number, run, input)
      default:
        throw new NoRunWaits(number, run)
    }
  }

  private async passOn(
    number: number,
    run: SavedRun,
    input: ContinueRunInput,
  ): Promise<FollowRunResult> {
    const request = PersonRequest.parse(run.waitsFor)
    if (input.seen.version !== null && input.seen.version !== request.version()) {
      throw new ReplyIsOutdated(`The run ${run.runId} waits for something else now.`)
    }
    const ask = input.interactive ? this.askPerson : null
    const carriesOn = !input.askFirst && (request.kind() === 'stopped' || ask === null)
    const said = input.reply ?? (carriesOn ? { kind: 'continue' as const } : null)
    if (said !== null) {
      request.requireFit(PersonReply.parse(said))
      return await this.resume(run, said, input.interactive)
    }
    const wait: RunWait = {
      kind: 'waiting',
      waitsFor: request.kind(),
      text: request.text(),
      replies: request.replies(),
      seen: false,
    }
    const waiting = { workflow: run.workflow, runId: run.runId, number, ending: wait }
    if (ask === null) return waiting
    const heard = await ask(wait)
    if (heard === null) return { ...waiting, ending: { ...wait, seen: true } }
    return await this.resume(run, heard, input.interactive)
  }

  /**
   * No other command works on the number while this one does. So a run that still counts as running
   * lost its process.
   */
  private async restart(
    number: number,
    run: SavedRun,
    input: ContinueRunInput,
  ): Promise<FollowRunResult> {
    if (input.askFirst || input.reply !== null) throw new ProcessIsGone(number, run)
    return await this.followRun({
      workflow: run.workflow,
      runId: run.runId,
      observerModel: observerModelOf(run),
      interactive: input.interactive,
      begin: { kind: 'restart' },
    })
  }

  private async resume(
    run: SavedRun,
    reply: PersonReplyInput,
    interactive: boolean,
  ): Promise<FollowRunResult> {
    return await this.followRun({
      workflow: run.workflow,
      runId: run.runId,
      observerModel: observerModelOf(run),
      interactive,
      begin: { kind: 'resume', reply },
    })
  }
}

/** Nobody continues an older attempt, because a newer one replaced it. */
function newestRun(number: number, runs: readonly SavedRun[]): SavedRun {
  const newest = RunHistory.fromIds(runs.map((run) => run.runId)).newest(number)
  const run = runs.find(({ runId }) => runId === newest?.value())
  if (run === undefined) throw new NeverRan(number)
  return run
}

/** Runs from before the observer had a model of its own observe with the model of the agents. */
function observerModelOf(run: SavedRun): string {
  const { model, observerModel } = SETTINGS_SCHEMA.parse(run.input)
  return observerModel === '' ? model : observerModel
}
