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
  /** Whether a stopped agent waits for words first or carries on when the person said nothing. */
  readonly askFirst: boolean
  readonly interactive: boolean
}

/** @riviere-role domain-error */
class NoRunWaits extends Error {
  constructor(number: number, newest: SavedRun | null) {
    super(
      newest === null
        ? `The factory never ran for ${String(number)}.`
        : `No run for ${String(number)} waits for you. The status of the newest run ${newest.runId} is ${newest.status}.`,
    )
    this.name = 'NoRunWaits'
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
  ) {}

  async execute(input: ContinueRunInput): Promise<FollowRunResult> {
    const number = IssueOrPullRequestNumber.parse(input.number).value()
    const run = waitingRun(number, await this.listRuns())
    const request = PersonRequest.parse(run.waitsFor)
    const said =
      input.reply ??
      (request.kind() === 'stopped' && !input.askFirst ? { kind: 'continue' as const } : null)
    const refusal = said === null ? null : request.refusalOf(PersonReply.parse(said))
    const wait: RunWait = {
      kind: 'waiting',
      waitsFor: request.kind(),
      text: request.text(),
      replies: request.replies(),
      refusal,
      seen: false,
    }
    const waiting = { workflow: run.workflow, runId: run.runId, number, ending: wait }
    if (refusal !== null) return waiting
    if (said !== null) return await this.resume(run, said, input.interactive)
    if (!input.interactive || this.askPerson === null) return waiting
    const heard = await this.askPerson(wait)
    if (heard === null) return { ...waiting, ending: { ...wait, seen: true } }
    return await this.resume(run, heard, input.interactive)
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

function waitingRun(number: number, runs: readonly SavedRun[]): SavedRun {
  const waiting = newestOf(
    number,
    runs.filter((run) => run.status === 'suspended'),
  )
  if (waiting === null) throw new NoRunWaits(number, newestOf(number, runs))
  return waiting
}

function newestOf(number: number, runs: readonly SavedRun[]): SavedRun | null {
  const newest = RunHistory.fromIds(runs.map((run) => run.runId)).newest(number)
  return runs.find((run) => run.runId === newest?.value()) ?? null
}

/** Runs from before the observer had a model of its own observe with the model of the agents. */
function observerModelOf(run: SavedRun): string {
  const { model, observerModel } = SETTINGS_SCHEMA.parse(run.input)
  return observerModel === '' ? model : observerModel
}
