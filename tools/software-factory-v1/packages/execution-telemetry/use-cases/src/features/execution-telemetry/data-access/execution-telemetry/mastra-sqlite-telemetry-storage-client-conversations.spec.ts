import type { AgentConversation } from '@software-factory/execution-telemetry-published-language'
import { afterEach, describe, expect, it } from 'vitest'
import {
  removeSandboxes,
  SandboxDatabase,
  type RunSeed,
} from '../../../../infra/external-clients/mastra-sqlite/__fixtures__/mastra-sqlite-sandbox'
import { MastraSqliteTelemetryStorageClient } from './mastra-sqlite-telemetry-storage-client'

afterEach(removeSandboxes)

const RUN = {
  runId: 'issue-501-35',
  createdAt: '2026-10-26T19:00:00.000Z',
  updatedAt: '2026-10-26T19:30:00.000Z',
} as const

const OPENED_PULL_REQUEST = {
  status: 'success',
  output: { pullRequestNumber: 579, pullRequestUrl: 'https://github.test/pull/579' },
}

function conversationWith(title: string, resolved = false): AgentConversation {
  return {
    kind: 'problem',
    title,
    raisedBy: 'implementer',
    context: 'The port is taken.',
    request: 'Can I use port 4322?',
    needs: 'A yes or another port.',
    messages: [],
    resolved,
  }
}

function questionWith(...conversations: readonly AgentConversation[]): object {
  return { kind: 'question', replies: ['answer'], version: '07b24d77', conversations }
}

async function conversationsOf(
  ...runs: readonly RunSeed[]
): Promise<readonly AgentConversation[] | undefined> {
  const sandbox = new SandboxDatabase()
  sandbox.seed(runs, [], [])
  const storage = new MastraSqliteTelemetryStorageClient(
    sandbox.client,
    () => true,
    () => '2026-10-26T20:00:00.000Z',
  )
  const [summary] = await storage.listRunSummaries()
  return summary?.conversations
}

function endedStep(conversations: readonly AgentConversation[]): object {
  return { status: 'success', endedAt: 1, output: { conversations } }
}

describe('the conversations in the summary of a run', () => {
  it('have the number that a reply goes to while they are unresolved', async () => {
    const conversations = await conversationsOf({
      ...RUN,
      snapshot: {
        status: 'suspended',
        context: {
          implement: {
            status: 'suspended',
            suspendPayload: questionWith(
              conversationWith('Taken port', true),
              conversationWith('Old file'),
            ),
          },
        },
      },
    })

    expect(conversations).toStrictEqual([
      { ...conversationWith('Old file'), number: 2 },
      conversationWith('Taken port', true),
    ])
  })

  it('contain what was resolved in the run, its newest review and the later runs', async () => {
    const inPlan = conversationWith('In the plan', true)
    const inReview = conversationWith('In the review', true)
    const conversations = await conversationsOf(
      {
        ...RUN,
        snapshot: {
          status: 'success',
          context: { 'open-pull-request': OPENED_PULL_REQUEST, implement: endedStep([inPlan]) },
        },
      },
      {
        ...RUN,
        workflowName: 'review-cycle',
        runId: `${RUN.runId}-review-1`,
        snapshot: { context: { 'collect-feedback': endedStep([inPlan, inReview]) } },
      },
      {
        workflowName: 'address-pull-request-feedback',
        runId: 'pull-request-579-1',
        createdAt: '2026-10-26T21:00:00.000Z',
        updatedAt: '2026-10-26T21:05:00.000Z',
        snapshot: {
          status: 'success',
          context: { 'address-feedback': endedStep([conversationWith('Later', true)]) },
        },
      },
    )

    expect(conversations?.map((each) => each.title)).toStrictEqual([
      'Later',
      'In the review',
      'In the plan',
    ])
  })

  describe('while the run works on a reply', () => {
    function runningWith(
      resumePayload: object,
      ...conversations: readonly AgentConversation[]
    ): RunSeed {
      return {
        ...RUN,
        snapshot: {
          status: 'running',
          context: {
            implement: {
              status: 'running',
              suspendPayload: questionWith(...conversations),
              resumePayload,
              resumedAt: Date.parse('2026-10-26T19:40:00.000Z'),
            },
          },
        },
      }
    }

    it.each([
      { conversation: 2, title: 'Old file' },
      { conversation: null, title: 'Taken port' },
    ])(
      'contain the message to conversation $conversation in $title',
      async ({ conversation, title }) => {
        const conversations = await conversationsOf(
          runningWith(
            { kind: 'answer', answer: 'What does it cost?', conversation },
            conversationWith('Taken port'),
            conversationWith('Old file'),
          ),
        )

        expect(conversations?.filter((each) => each.messages.length > 0)).toStrictEqual([
          {
            ...conversationWith(title),
            messages: [
              { from: 'person', text: 'What does it cost?', at: '2026-10-26T19:40:00.000Z' },
            ],
          },
        ])
      },
    )

    it('are resolved when the reply is not an answer', async () => {
      const conversations = await conversationsOf(
        runningWith({ kind: 'approve' }, conversationWith('The plan is ready')),
      )

      expect(conversations).toStrictEqual([conversationWith('The plan is ready', true)])
    })

    it.each([
      { said: 'after the reply', at: '2026-10-26T19:40:01.000Z', count: 1 },
      { said: 'before the reply', at: '2026-10-26T19:20:00.000Z', count: 2 },
    ])('are listed $count times when the review settled one $said', async ({ at, count }) => {
      const settled = {
        ...conversationWith('The review has 2 findings', true),
        messages: [{ from: 'person', text: 'Approved.', at }] as const,
      }

      const conversations = await conversationsOf(
        runningWith({ kind: 'approve' }, conversationWith('The review has 2 findings')),
        {
          ...RUN,
          workflowName: 'review-cycle',
          runId: `${RUN.runId}-review-1`,
          snapshot: { context: { 'approve-responses': endedStep([settled]) } },
        },
      )

      expect(conversations).toHaveLength(count)
      expect(conversations).toContainEqual(settled)
    })

    it('are left out when an older factory asked', async () => {
      const run = runningWith({ kind: 'approve' })

      expect(await conversationsOf(run)).toStrictEqual([])
    })
  })
})
