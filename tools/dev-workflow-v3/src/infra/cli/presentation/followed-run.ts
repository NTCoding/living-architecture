import { formatFailure } from './failure'
import { formatWait, formatWaysToReply } from './run-wait'
import type { TextOutput } from './text-output'

type RunWaitView = Parameters<typeof formatWaysToReply>[0] & {
  readonly kind: 'waiting'
  /** Whether the person already saw in this terminal what the run waits for. */
  readonly seen: boolean
}

type FinishedView = {
  readonly kind: 'finished'
  readonly pullRequestUrl: string
  readonly reviewerStatuses: Readonly<Record<string, string>>
  readonly limitReached: boolean
  readonly coderabbitStatus: 'reviewed' | 'rate-limited' | 'skipped' | 'not-reviewed'
  /** Null when nobody waited for the checks on GitHub. */
  readonly githubChecks: 'passed' | 'left-out' | null
  readonly openThreads: readonly string[]
  readonly changesRequestedBy: readonly string[]
}

type FollowedRunView = {
  readonly workflow:
    | 'start-implementation'
    | 'review-pull-request'
    | 'address-pull-request-feedback'
  readonly runId: string
  readonly number: number
  readonly ending: RunWaitView | FinishedView | { readonly kind: 'failed'; readonly reason: string }
}

/**
 * Tells the person how a run ended and what they do next.
 *
 * @riviere-role cli-output-formatter
 */
export function formatFollowedRun(run: FollowedRunView): TextOutput {
  switch (run.ending.kind) {
    case 'waiting':
      return {
        text: [
          run.ending.seen ? '' : formatWait(run.ending),
          formatWaysToReply(run.ending, run.number),
        ].join('\n'),
        exitCode: 3,
      }
    case 'failed':
      return formatFailure(run.ending.reason, nextStepAfterFailure(run))
    case 'finished':
      return { text: resultOf(run, run.ending), exitCode: 0 }
  }
}

function nextStepAfterFailure(run: FollowedRunView): string {
  return [
    '',
    `The run ${run.runId} failed.`,
    '',
    run.workflow === 'start-implementation'
      ? 'Nothing was merged. Solve the problem first. Then run the command again. The agents start again on a new branch. The code they wrote until now stays in its own folder.'
      : 'Solve the problem first. Then run the command again.',
  ].join('\n')
}

function resultOf(run: FollowedRunView, finished: FinishedView): string {
  return [
    '',
    `The run ${run.runId} has finished.`,
    '',
    `  ${finished.pullRequestUrl}`,
    '',
    ...outcomeOf(run, finished),
    ...openWork(finished),
  ].join('\n')
}

function outcomeOf(run: FollowedRunView, finished: FinishedView): readonly string[] {
  switch (run.workflow) {
    case 'start-implementation':
      return [
        'The pull request is ready for you to review. The factory never merges it.',
        ...(finished.limitReached
          ? ['The review cycle limit was reached before every reviewer approved.']
          : []),
        ...checksOf(finished),
        ...codeRabbitOf(finished),
      ]
    case 'review-pull-request':
      return Object.entries(finished.reviewerStatuses).map(
        ([reviewer, status]) => `${reviewer}: ${status}`,
      )
    case 'address-pull-request-feedback':
      return ['All the open feedback has a response.', ...checksOf(finished)]
  }
}

function checksOf(finished: FinishedView): readonly string[] {
  switch (finished.githubChecks) {
    case null:
      return []
    case 'passed':
      return ['All checks on GitHub passed.']
    case 'left-out':
      return ['Not all checks on GitHub passed. You decided to go on without them.']
  }
}

function codeRabbitOf(finished: FinishedView): readonly string[] {
  switch (finished.coderabbitStatus) {
    case 'reviewed':
      return []
    case 'rate-limited':
      return ["CodeRabbit didn't review the pull request because it reached its rate limit."]
    case 'skipped':
      return ['CodeRabbit skipped the pull request. The report on GitHub shows its reason.']
    case 'not-reviewed':
      return [
        "CodeRabbit didn't review the pull request. Ask it for a review or decide without one.",
      ]
  }
}

function openWork(finished: FinishedView): readonly string[] {
  return [
    ...(finished.openThreads.length === 0
      ? []
      : ['', 'Threads that are still open:', ...finished.openThreads.map((url) => `  ${url}`)]),
    ...(finished.changesRequestedBy.length === 0
      ? []
      : ['', `These reviewers still request changes: ${finished.changesRequestedBy.join(', ')}`]),
  ]
}
