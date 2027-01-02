import type {
  ExecutionRunSummary,
  ReviewerName,
  ReviewerVerdict,
  RunActivity,
  RunWait,
  StepTiming,
} from '@software-factory/execution-telemetry-published-language'
import { openConversationsOf } from './open-conversations'

/**
 * What a ticket does at the moment, in words for the top of its page.
 * @riviere-role ui-state-hook
 */
export interface TicketStatus {
  readonly heading: string
  readonly rightNow?: RunActivity | undefined
  /** Why the run can't carry on. */
  readonly reason?: string | undefined
  readonly yourPart?: string | undefined
}

const REVIEW_LATER = 'Nothing yet. You review the pull request when the AI review is done.'
const APPROVE_PLAN_LATER = 'Nothing yet. You approve the plan when it is written.'

const AGENT_BY_REVIEWER: Readonly<Record<ReviewerName, string>> = {
  arch: 'architecture-review',
  'code-review': 'code-review',
  bugs: 'bug-scanner',
  'task-check': 'task-check',
  coderabbit: 'CodeRabbit',
}

/** @riviere-role ui-state-hook */
export function agentOfReviewer(reviewer: ReviewerName): string {
  return AGENT_BY_REVIEWER[reviewer]
}

/** @riviere-role ui-state-hook */
export function listed(words: readonly string[]): string {
  return new Intl.ListFormat('en-GB').format(words)
}

/** The round goes on after the last reviewer, for example with the checks on GitHub. */
function reviewHeading(
  { label }: StepTiming,
  before: StepTiming | undefined,
  verdicts: readonly ReviewerVerdict[],
): string {
  if (verdicts.length > 0 && stillReading(verdicts).length === 0) {
    return 'The AI reviewers are done'
  }
  return before?.step === 'fix'
    ? `${label}: the reviewers are checking the fixes`
    : 'AI reviewers are reading the code'
}

function fixHeading(before: StepTiming | undefined): string {
  return before?.step === 'github-checks'
    ? 'The implementer agent is fixing the failed checks'
    : 'The implementer agent is fixing the findings'
}

function workingHeading({ steps, verdicts }: ExecutionRunSummary): string {
  const newest = steps.at(-1)
  switch (newest?.step) {
    case undefined:
      return 'The agents are starting'
    case 'setup':
      return 'The workspace is being prepared'
    case 'plan':
      return 'The planner agent is writing the plan'
    case 'implement':
      return 'The implementer agent is writing the code'
    case 'ai-review':
      return reviewHeading(newest, steps.at(-2), verdicts)
    case 'fix':
      return fixHeading(steps.at(-2))
    case 'github-checks':
      return 'GitHub is checking the pull request'
    case 'human-review':
      return 'The pull request is ready for your review'
  }
}

function sentenceAbout(count: number, one: string, more: string): string {
  return count === 1 ? `1 ${one}` : `${String(count)} ${more}`
}

function stillReading(verdicts: readonly ReviewerVerdict[]): readonly ReviewerVerdict[] {
  return verdicts.filter(({ status }) => status === 'waiting' || status === 'pending')
}

/** Who still reads, and what the others decided. */
function reviewersNow(verdicts: readonly ReviewerVerdict[]): string | undefined {
  const reading = stillReading(verdicts)
  const approved = verdicts.filter(({ status }) => status === 'passed').length
  const objected = verdicts.filter(({ status }) => status === 'findings').length
  if (reading.length === 0) {
    return undefined
  }
  if (approved + objected === 0) {
    return `All ${String(reading.length)} reviewers are reading it.`
  }
  const names = listed(reading.map(({ reviewer }) => agentOfReviewer(reviewer)))
  const readers = reading.length === 1 ? `The ${names} agent is` : `The ${names} agents are`
  const decisions = [
    ...(approved === 0 ? [] : [`${approvedBy(approved, objected)} approved it.`]),
    ...(objected === 0 ? [] : [`${sentenceAbout(objected, 'has', 'have')} findings.`]),
  ]
  return [`${readers} still reading.`, ...decisions].join(' ')
}

function approvedBy(approved: number, objected: number): string {
  if (objected > 0) {
    return String(approved)
  }
  return approved === 1 ? 'The other one' : `The other ${String(approved)}`
}

function activityOf(run: ExecutionRunSummary): RunActivity | undefined {
  const reviewers = run.steps.at(-1)?.step === 'ai-review' ? reviewersNow(run.verdicts) : undefined
  return reviewers === undefined ? run.activity : { doing: reviewers }
}

function answersFor(questions: number): string {
  return questions > 1 ? `${String(questions)} answers` : 'an answer'
}

function stoppedStatus(run: ExecutionRunSummary, wait: RunWait): TicketStatus {
  const open = openConversationsOf(run)
  switch (wait.kind) {
    case 'plan':
      return {
        heading: 'The plan needs your approval',
        rightNow: { doing: 'Nothing is running. The agent needs your approval.' },
      }
    case 'responses':
      return {
        heading: 'The fixes need your approval',
        rightNow: { doing: 'Nothing is running. The agent needs your approval.' },
      }
    case 'stopped':
      return {
        heading: 'The agents stopped before they finished',
        rightNow: { doing: 'Nothing is running. The factory needs an answer from you.' },
      }
    case 'question':
      return {
        heading: `The ${open[0]?.raisedBy ?? 'implementer'} agent stopped`,
        rightNow: {
          doing: `Nothing is running. The agent needs ${answersFor(open.length)} from you.`,
        },
      }
  }
}

function workingStatus(run: ExecutionRunSummary): TicketStatus {
  if (run.planApproval === 'given' && run.steps.at(-1)?.step === 'plan') {
    return { heading: 'The implementer agent is starting', yourPart: REVIEW_LATER }
  }
  return {
    heading: workingHeading(run),
    rightNow: activityOf(run),
    yourPart: nextPartOf(run),
  }
}

/** What the person does next while the agents still work. */
function nextPartOf({ steps, planApproval }: ExecutionRunSummary): string {
  const hasPlan = steps.some(({ step }) => step !== 'setup' && step !== 'plan')
  return planApproval === 'needed' && !hasPlan ? APPROVE_PLAN_LATER : REVIEW_LATER
}

/** @riviere-role ui-state-hook */
export function statusOfTicket(run: ExecutionRunSummary): TicketStatus {
  if (run.issueClosed === true) {
    return { heading: 'This ticket is finished' }
  }
  switch (run.status) {
    case 'queued':
      return { heading: 'The agents are starting', yourPart: nextPartOf(run) }
    case 'running':
      return workingStatus(run)
    case 'suspended':
      return run.waitsFor === undefined
        ? {
            heading: 'The agents can’t continue',
            reason: 'They were started by an older version of the factory.',
          }
        : stoppedStatus(run, run.waitsFor)
    case 'failed':
      return {
        heading: 'The agents failed',
        reason: run.failureReason ?? 'No error message was recorded.',
      }
    case 'completed':
      return {
        heading:
          run.prNumber === undefined
            ? 'The agents are done'
            : `Pull request #${String(run.prNumber)} is ready for your review`,
      }
  }
}
