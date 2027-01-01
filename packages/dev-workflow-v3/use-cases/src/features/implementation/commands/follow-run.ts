import { z } from 'zod'
import { BranchName, PersonRequest, RunId } from '@living-architecture/dev-workflow-v3-domain-model'

const FINISHED_RUN_SCHEMA = z.object({
  pullRequestNumber: z.number(),
  pullRequestUrl: z.string(),
  reviewerStatuses: z.record(z.string(), z.string()),
  limitReached: z.boolean(),
  coderabbitStatus: z.enum(['reviewed', 'rate-limited', 'skipped', 'not-reviewed']),
  githubChecks: z.enum(['passed', 'left-out']).nullable(),
  openThreads: z.array(z.string()),
  changesRequestedBy: z.array(z.string()),
})

type FactoryWorkflow =
  | 'start-implementation'
  | 'review-pull-request'
  | 'address-pull-request-feedback'

/**
 * What a person says to a run that waits for them.
 *
 * @riviere-role command-use-case-input
 */
export type PersonReplyInput =
  | { readonly kind: 'approve' }
  /** The conversation is the number of it, or null for the first one that is open. */
  | {
      readonly kind: 'answer'
      readonly answer: string
      readonly conversation: number | null
    }
  | { readonly kind: 'continue' }
  | { readonly kind: 'skip' }

/** @riviere-role command-use-case-input */
export interface FollowRunInput {
  readonly workflow: FactoryWorkflow
  readonly runId: string
  readonly observerModel: string
  /** Whether somebody sits at this terminal to answer the run. */
  readonly interactive: boolean
  readonly begin:
    | { readonly kind: 'start'; readonly input: unknown }
    | { readonly kind: 'resume'; readonly reply: PersonReplyInput }
    /** Carries on with a run whose process stopped. */
    | { readonly kind: 'restart' }
}

/** @riviere-role command-use-case-result-value */
export interface RunWait {
  readonly kind: 'waiting'
  readonly waitsFor: 'question' | 'stopped' | 'plan' | 'responses'
  readonly text: string
  readonly replies: readonly ('approve' | 'answer' | 'continue' | 'skip')[]
  /** Whether the person already saw this in the terminal and left it unanswered. */
  readonly seen: boolean
}

/** @riviere-role command-use-case-result */
export interface FollowRunResult {
  readonly workflow: FactoryWorkflow
  readonly runId: string
  /** The number of the issue or the pull request that a person continues the run with. */
  readonly number: number
  readonly ending:
    | RunWait
    | { readonly kind: 'failed'; readonly reason: string }
    | ({ readonly kind: 'finished' } & Readonly<z.infer<typeof FINISHED_RUN_SCHEMA>>)
}

type RunRest =
  | { readonly kind: 'finished'; readonly result: unknown }
  | { readonly kind: 'suspended'; readonly payload: unknown }
  | { readonly kind: 'stopped'; readonly reason: string }

type FollowedRun = {
  readonly workflow: FactoryWorkflow
  readonly runId: string
  readonly reviewCycleRunIds: readonly string[]
}

type Collaborators = {
  readonly start: (run: FollowedRun, input: unknown) => Promise<RunRest>
  readonly resume: (run: FollowedRun, resumeData: unknown) => Promise<RunRest>
  readonly restart: (run: FollowedRun) => Promise<RunRest>
  readonly readHeadBranch: (pullRequestNumber: number) => Promise<string>
  /** Rejects when another command already changes the branch of this issue or with this name. */
  readonly workAloneOnBranch: <Result>(
    subject: string,
    work: () => Promise<Result>,
  ) => Promise<Result>
  /** Announces that nothing refuses the command any more and that the run works from now on. */
  readonly announce: (runId: string, begin: FollowRunInput['begin']['kind']) => void
  readonly notifyPerson: (runId: string) => Promise<void>
  /**
   * Shows the person what the run waits for and hears what they say, if they say anything. Null
   * when nobody can type in this terminal.
   */
  readonly askPerson: ((wait: RunWait) => Promise<PersonReplyInput | null>) | null
  readonly useObserverModel: (model: string) => void
}

/**
 * Lets a run work until it ends or until it waits for a person who doesn't answer here.
 *
 * @riviere-role command-use-case
 */
export class FollowRun {
  constructor(private readonly collaborators: Collaborators) {}

  async execute(input: FollowRunInput): Promise<FollowRunResult> {
    const id = RunId.parse(input.runId)
    const subject = await this.branchSubject(input.workflow, id)
    const work = async () => await this.follow(input, id)
    return subject === null
      ? await work()
      : await this.collaborators.workAloneOnBranch(subject, work)
  }

  /** What the branch that the run changes is for, or null when the run changes no branch. */
  private async branchSubject(workflow: FactoryWorkflow, id: RunId): Promise<string | null> {
    switch (workflow) {
      case 'start-implementation':
        return id.subject()
      case 'address-pull-request-feedback':
        return BranchName.parse(await this.collaborators.readHeadBranch(id.number())).subject()
      case 'review-pull-request':
        return null
    }
  }

  private async follow(input: FollowRunInput, id: RunId): Promise<FollowRunResult> {
    const run = {
      workflow: input.workflow,
      runId: id.value(),
      reviewCycleRunIds: id.reviewCycles(),
    }
    this.collaborators.useObserverModel(input.observerModel)
    const rest = await this.begin(run, input.begin)
    return {
      workflow: run.workflow,
      runId: run.runId,
      number: id.number(),
      ending: await this.followOn(run, rest, input.interactive),
    }
  }

  private async begin(run: FollowedRun, begin: FollowRunInput['begin']): Promise<RunRest> {
    this.collaborators.announce(run.runId, begin.kind)
    switch (begin.kind) {
      case 'start':
        return await this.collaborators.start(run, begin.input)
      case 'resume':
        return await this.collaborators.resume(run, begin.reply)
      case 'restart':
        return await this.collaborators.restart(run)
    }
  }

  private async followOn(
    run: FollowedRun,
    rest: RunRest,
    interactive: boolean,
  ): Promise<FollowRunResult['ending']> {
    switch (rest.kind) {
      case 'finished':
        return { kind: 'finished', ...FINISHED_RUN_SCHEMA.parse(rest.result) }
      case 'stopped':
        return { kind: 'failed', reason: rest.reason }
      case 'suspended': {
        const wait = waitFor(PersonRequest.parse(rest.payload))
        await this.collaborators.notifyPerson(run.runId)
        const ask = interactive ? this.collaborators.askPerson : null
        if (ask === null) return wait
        const reply = await ask(wait)
        if (reply === null) return { ...wait, seen: true }
        return await this.followOn(
          run,
          await this.begin(run, { kind: 'resume', reply }),
          interactive,
        )
      }
    }
  }
}

function waitFor(request: PersonRequest): RunWait {
  return {
    kind: 'waiting',
    waitsFor: request.kind(),
    text: request.text(),
    replies: request.replies(),
    seen: false,
  }
}
