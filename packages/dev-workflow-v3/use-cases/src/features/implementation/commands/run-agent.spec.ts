import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { RunAgent } from './run-agent'
import type { AgentGenerationInput, AgentGenerationResult } from './run-agent'
import {
  agentAsks,
  generated,
  questionText,
  stoppedBecause,
} from './__fixtures__/agent-test-fixtures'

const work = {
  agentId: 'planner',
  model: 'anthropic/claude-sonnet-4-6',
  thinking: 'low',
  subject: 'issue-455',
  brief: 'You are the planner.',
  prompt: 'Plan it.',
  worktreePath: '/worktrees/issue-455',
  access: 'read' as const,
  answerSchema: z.object({ ready: z.boolean() }),
  maxSteps: 20,
  timeBudgetMs: 1000,
}

async function resultOf(response: AgentGenerationResult) {
  return await new RunAgent(
    async () => response,
    () => 'REPO RULES',
    async () => 'unchanged',
  ).execute(work)
}

async function requestSent(): Promise<AgentGenerationInput | undefined> {
  const requests: AgentGenerationInput[] = []
  await new RunAgent(
    async (request) => {
      requests.push(request)
      return generated({ ready: true })
    },
    (path) => `RULES OF ${path}`,
    async () => 'unchanged',
  ).execute(work)
  return requests[0]
}

describe('RunAgent', () => {
  it('returns the answer of the agent', async () => {
    expect(await resultOf(generated({ ready: true }))).toStrictEqual({
      outcome: {
        kind: 'answer',
        answer: { ready: true },
      },
    })
  })

  it('shows the agent the guidance of the worktree before its brief', async () => {
    const request = await requestSent()

    expect(request?.instructions).toMatch(
      /^RULES OF \/worktrees\/issue-455\n[^]*You are the planner\.$/,
    )
  })

  it('remembers the work of the agent under the subject', async () => {
    const request = await requestSent()

    expect(request?.threadId).toBe('issue-455-planner')
  })

  it('waits for an answer when the agent asks a question', async () => {
    expect(await resultOf(agentAsks('Which port?'))).toStrictEqual({
      outcome: {
        kind: 'waiting',
        request: expect.objectContaining({
          kind: 'question',
          question: questionText('Which port?'),
        }),
      },
    })
  })

  it.each([null, 'text', {}, { question: 7 }])(
    'waits with a general question when the agent asks with %j',
    async (payload) => {
      expect(await resultOf(stoppedBecause('suspended', payload))).toStrictEqual({
        outcome: {
          kind: 'waiting',
          request: expect.objectContaining({ question: 'The agent is waiting for an answer.' }),
        },
      })
    },
  )

  it.each([
    ['aborted', 'The planner ran out of time.'],
    ['tool-calls', 'The planner used all its steps without finishing.'],
  ])('waits for the person when the generation ends as %s', async (finishReason, reason) => {
    expect(await resultOf(stoppedBecause(finishReason))).toStrictEqual({
      outcome: {
        kind: 'waiting',
        request: expect.objectContaining({
          kind: 'stopped',
          reason: expect.stringContaining(reason),
        }),
      },
    })
  })

  it('fails when the answer does not have the expected shape', async () => {
    await expect(resultOf(generated({ ready: 'yes' }))).rejects.toThrow(
      'The planner did not return the expected data. finishReason=stop',
    )
  })
  it('fails when an agent that may only read changed the worktree', async () => {
    const states = ['before', 'after']
    const runAgent = new RunAgent(
      async () => generated({ ready: true }),
      () => 'REPO RULES',
      async () => String(states.shift()),
    )

    await expect(runAgent.execute(work)).rejects.toThrow(
      'The planner may only read, but the worktree /worktrees/issue-455 changed while it worked.',
    )
  })

  it('does not start again while nobody undid the change', async () => {
    const states = ['before', 'after', 'after']
    const generate = vi.fn(async () => generated({ ready: true }))
    const runAgent = new RunAgent(
      generate,
      () => 'REPO RULES',
      async () => String(states.shift()),
    )
    await runAgent.execute(work).catch(() => undefined)
    await runAgent.execute(work).catch(() => undefined)

    expect(generate).toHaveBeenCalledTimes(1)
  })

  it('works again after somebody undid the change', async () => {
    const states = ['before', 'after', 'before', 'before']
    const runAgent = new RunAgent(
      async () => generated({ ready: true }),
      () => 'REPO RULES',
      async () => String(states.shift()),
    )
    await runAgent.execute(work).catch(() => undefined)

    expect((await runAgent.execute(work)).outcome.kind).toBe('answer')
  })

  it('lets an agent that may write change the worktree', async () => {
    const states = ['before', 'after']
    const runAgent = new RunAgent(
      async () => generated({ ready: true }),
      () => 'REPO RULES',
      async () => String(states.shift()),
    )

    expect((await runAgent.execute({ ...work, access: 'write' })).outcome.kind).toBe('answer')
  })
})
