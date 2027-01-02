import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { RunAgent } from './run-agent'
import type { AgentGenerationInput, AgentGenerationResult } from './run-agent'
import { agentRaises, generated, raised, stoppedBecause } from './__fixtures__/agent-test-fixtures'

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

  it('waits for the person with everything that the agent raised', async () => {
    expect(await resultOf(agentRaises('Which port?', 'Which unit?'))).toStrictEqual({
      outcome: {
        kind: 'waiting',
        request: expect.objectContaining({
          kind: 'question',
          conversations: [
            expect.objectContaining({ ...raised('Which port?'), raisedBy: 'planner' }),
            expect.objectContaining({ ...raised('Which unit?'), raisedBy: 'planner' }),
          ],
        }),
      },
    })
  })

  it.each([null, 'text', {}, { conversations: [] }])(
    'fails when the agent waits without saying what for: %j',
    async (payload) => {
      await expect(resultOf(stoppedBecause('suspended', payload))).rejects.toThrow(
        'The planner stopped without saying what it needs from a person.',
      )
    },
  )

  it.each([
    ['aborted', 'I ran out of time'],
    ['stuck', 'I was stuck for 15 minutes'],
    ['tool-calls', 'I used all my steps'],
  ])('waits for the person when the generation ends as %s', async (finishReason, title) => {
    expect(await resultOf(stoppedBecause(finishReason))).toStrictEqual({
      outcome: {
        kind: 'waiting',
        request: expect.objectContaining({
          kind: 'stopped',
          conversations: [expect.objectContaining({ title, raisedBy: 'planner' })],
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
