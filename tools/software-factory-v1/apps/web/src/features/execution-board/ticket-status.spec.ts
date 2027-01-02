import type {
  AgentConversation,
  ExecutionRunSummary,
  ReviewerVerdict,
  RunWaitKind,
  StepTiming,
} from '@software-factory/execution-telemetry-published-language'
import { describe, expect, it } from 'vitest'
import { runWith } from './__fixtures__/client-with-run'
import { statusOfTicket } from './ticket-status'

function stepAt(step: StepTiming['step'], label = 'AI review 1'): StepTiming {
  return { step, label, durationSeconds: 60, status: 'running' }
}

function conversationFrom(raisedBy: string, number: number): AgentConversation {
  return {
    kind: 'problem',
    title: `Problem ${String(number)}`,
    raisedBy,
    context: 'The file has no stage.',
    request: 'Can I delete it?',
    needs: 'I need a yes or a no.',
    messages: [],
    resolved: false,
    number,
  }
}

function stoppedRun(
  kind: RunWaitKind,
  conversations: readonly AgentConversation[] = [],
): ExecutionRunSummary {
  return runWith({
    status: 'suspended',
    waitsFor: { kind, replies: ['answer'], number: 511, runId: 'issue-511' },
    conversations,
  })
}

describe('statusOfTicket', () => {
  describe('while the agents work', () => {
    it.each([
      { steps: [], heading: 'The agents are starting' },
      { steps: [stepAt('setup')], heading: 'The workspace is being prepared' },
      { steps: [stepAt('plan')], heading: 'The planner agent is writing the plan' },
      { steps: [stepAt('implement')], heading: 'The implementer agent is writing the code' },
      { steps: [stepAt('ai-review')], heading: 'AI reviewers are reading the code' },
      {
        steps: [stepAt('fix'), stepAt('ai-review', 'AI review 2')],
        heading: 'AI review 2: the reviewers are checking the fixes',
      },
      {
        steps: [stepAt('ai-review'), stepAt('fix')],
        heading: 'The implementer agent is fixing the findings',
      },
      {
        steps: [stepAt('github-checks'), stepAt('fix')],
        heading: 'The implementer agent is fixing the failed checks',
      },
      { steps: [stepAt('github-checks')], heading: 'GitHub is checking the pull request' },
      { steps: [stepAt('human-review')], heading: 'The pull request is ready for your review' },
    ])('has the heading "$heading"', ({ steps, heading }) => {
      expect(statusOfTicket(runWith({ steps })).heading).toBe(heading)
    })

    it.each([
      { planApproval: 'needed', step: 'plan', yourPart: /approve the plan/ },
      { planApproval: 'given', step: 'plan', yourPart: /review the pull request/ },
      { planApproval: undefined, step: 'plan', yourPart: /review the pull request/ },
      { planApproval: 'needed', step: 'implement', yourPart: /review the pull request/ },
    ] as const)(
      'has $yourPart as the part of the person at $step when the plan approval is $planApproval',
      ({ planApproval, step, yourPart }) => {
        const run = runWith({ planApproval, steps: [stepAt('setup'), stepAt(step)] })

        expect(statusOfTicket(run).yourPart).toMatch(yourPart)
      },
    )

    it('says that the implementer starts as soon as the plan is approved', () => {
      const run = runWith({ planApproval: 'given', steps: [stepAt('setup'), stepAt('plan')] })

      expect(statusOfTicket(run).heading).toBe('The implementer agent is starting')
    })

    it('has the command that the agent runs', () => {
      const activity = { doing: 'Running the tests', subject: 'pnpm nx test riviere-cli' }

      expect(
        statusOfTicket(runWith({ steps: [stepAt('implement')], activity })).rightNow,
      ).toStrictEqual(activity)
    })

    it('has the heading "The agents are starting" for a run in the queue', () => {
      expect(statusOfTicket(runWith({ status: 'queued' })).heading).toBe('The agents are starting')
    })
  })

  describe('while the reviewers read', () => {
    it.each<{ verdicts: readonly ReviewerVerdict['status'][]; doing: string }>([
      {
        verdicts: ['waiting', 'waiting', 'pending', 'waiting'],
        doing: 'All 4 reviewers are reading it.',
      },
      {
        verdicts: ['passed', 'passed', 'waiting', 'passed'],
        doing: 'The bug-scanner agent is still reading. The other 3 approved it.',
      },
      {
        verdicts: ['passed', 'waiting', 'waiting', 'waiting'],
        doing:
          'The code-review, bug-scanner and task-check agents are still reading. The other one approved it.',
      },
      {
        verdicts: ['passed', 'findings', 'waiting', 'passed'],
        doing: 'The bug-scanner agent is still reading. 2 approved it. 1 has findings.',
      },
      {
        verdicts: ['findings', 'findings', 'waiting', 'waiting'],
        doing: 'The bug-scanner and task-check agents are still reading. 2 have findings.',
      },
    ])('contains "$doing"', ({ verdicts, doing }) => {
      const reviewers = ['arch', 'code-review', 'bugs', 'task-check'] as const
      const run = runWith({
        steps: [stepAt('ai-review')],
        verdicts: verdicts.flatMap((status, index) => {
          const reviewer = reviewers[index]
          return reviewer === undefined ? [] : [{ reviewer, status }]
        }),
      })

      expect(statusOfTicket(run).rightNow).toStrictEqual({ doing })
    })

    it('has the activity of the run once every reviewer decided', () => {
      const activity = { doing: 'Waiting for the checks on GitHub' }
      const run = runWith({
        steps: [stepAt('ai-review')],
        verdicts: [{ reviewer: 'arch', status: 'passed' }],
        activity,
      })

      expect(statusOfTicket(run)).toMatchObject({
        heading: 'The AI reviewers are done',
        rightNow: activity,
      })
    })
  })

  describe('while the run is stopped', () => {
    it.each([
      { kind: 'plan' as const, heading: 'The plan needs your approval' },
      { kind: 'responses' as const, heading: 'The fixes need your approval' },
      { kind: 'stopped' as const, heading: 'The agents stopped before they finished' },
      { kind: 'question' as const, heading: 'The implementer agent stopped' },
    ])('has the heading "$heading" when it needs a reply to a $kind', ({ kind, heading }) => {
      expect(statusOfTicket(stoppedRun(kind)).heading).toBe(heading)
    })

    it.each([
      { raised: 1, doing: 'Nothing is running. The agent needs an answer from you.' },
      { raised: 2, doing: 'Nothing is running. The agent needs 2 answers from you.' },
    ])('contains "$doing"', ({ raised, doing }) => {
      const conversations = Array.from({ length: raised }, (_, index) =>
        conversationFrom('planner', index + 1),
      )

      expect(statusOfTicket(stoppedRun('question', conversations))).toStrictEqual({
        heading: 'The planner agent stopped',
        rightNow: { doing },
      })
    })

    it('has a reason when an older factory started the run', () => {
      expect(statusOfTicket(runWith({ status: 'suspended' })).reason).toBe(
        'They were started by an older version of the factory.',
      )
    })
  })

  describe('after the run', () => {
    it.each([
      { failureReason: 'The model didn’t respond.', reason: 'The model didn’t respond.' },
      { failureReason: undefined, reason: 'No error message was recorded.' },
    ])('has the reason "$reason" when it failed', ({ failureReason, reason }) => {
      expect(statusOfTicket(runWith({ status: 'failed', failureReason }))).toStrictEqual({
        heading: 'The agents failed',
        reason,
      })
    })

    it.each([
      { prNumber: 552, heading: 'Pull request #552 is ready for your review' },
      { prNumber: undefined, heading: 'The agents are done' },
    ])('has the heading "$heading" when it is completed', ({ prNumber, heading }) => {
      expect(statusOfTicket(runWith({ status: 'completed', prNumber })).heading).toBe(heading)
    })

    it('has only a heading once the issue is closed', () => {
      expect(statusOfTicket(runWith({ status: 'failed', issueClosed: true }))).toStrictEqual({
        heading: 'This ticket is finished',
      })
    })
  })
})
