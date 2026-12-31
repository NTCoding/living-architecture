import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { Mastra } from '@mastra/core'
import { createMastraWorkflow, mastraRunFailure } from './mastra-workflow'
import type { MastraRunOutcome } from './mastra-run'
import type { MastraStepDeclaration } from './mastra-workflow'

const stateSchema = z.object({ count: z.number() })

describe('createMastraWorkflow', () => {
  it('rejects a workflow with no steps', () => {
    expect(() =>
      createMastraWorkflow({
        id: 'empty',
        inputSchema: stateSchema,
        outputSchema: stateSchema,
        entries: [],
        onFailure: null,
        onOutcome: null,
      }),
    ).toThrow('The workflow empty has no steps.')
  })

  it('passes on what the run said about its failure', () => {
    const failure = mastraRunFailure({
      error: { message: 'gh rejected the push' },
      runId: 'issue-455',
      workflowId: 'start-implementation',
      getInitData: () => ({ issueNumber: 455 }),
    })

    expect(failure).toStrictEqual({
      workflowId: 'start-implementation',
      runId: 'issue-455',
      message: 'gh rejected the push',
      startedWith: { issueNumber: 455 },
    })
  })

  it('says the run gave no reason when the failure carries none', () => {
    const failure = mastraRunFailure({
      runId: 'issue-455',
      workflowId: 'start-implementation',
      getInitData: () => null,
    })

    expect(failure.message).toBe('The run stopped without saying why.')
  })
})

type StepRun = MastraStepDeclaration['run']

class NestedStepBroke extends Error {}

function workflowWith(id: string, run: StepRun) {
  return createMastraWorkflow({
    id,
    inputSchema: z.unknown(),
    outputSchema: z.unknown(),
    entries: [
      {
        kind: 'one',
        step: {
          id: `${id}-step`,
          inputSchema: z.unknown(),
          outputSchema: z.unknown(),
          suspendSchema: z.unknown(),
          resumeSchema: z.unknown(),
          retries: null,
          scorers: {},
          run,
        },
      },
    ],
    onFailure: null,
    onOutcome: null,
  })
}

async function nestedRunOf(nested: StepRun, cancelled = false) {
  const outcomes: MastraRunOutcome[] = []
  const studio = new Mastra({
    workflows: {
      nested: workflowWith('nested', async (behaviour) => {
        if (cancelled) await cancelNestedRun()
        return await nested(behaviour)
      }),
      parent: workflowWith('parent', async ({ data, resumeData, suspend, workflow }) => {
        const outcome =
          resumeData === undefined
            ? await workflow('nested').start({ runId: 'nested-1', input: data })
            : await workflow('nested').resume({ runId: 'nested-1', resumeData })
        outcomes.push(outcome)
        return outcome.kind === 'suspended' ? await suspend(outcome.payload) : outcome
      }),
    },
  })
  async function cancelNestedRun(): Promise<void> {
    const run = await studio.getWorkflow('nested').createRun({ runId: 'nested-1' })
    await run.cancel()
  }
  const run = await studio.getWorkflow('parent').createRun({ runId: 'parent-1' })
  await run.start({ inputData: { count: 1 } })
  return { run, outcomes }
}

describe('a nested workflow run', () => {
  it('hands its result back when it finishes', async () => {
    const { outcomes } = await nestedRunOf(async ({ data }) => data)

    expect(outcomes).toStrictEqual([{ kind: 'finished', result: { count: 1 } }])
  })

  it('hands back what it waits for when it suspends', async () => {
    const { outcomes } = await nestedRunOf(async ({ suspend }) => suspend({ question: 'Why?' }))

    expect(outcomes).toStrictEqual([
      { kind: 'suspended', payload: expect.objectContaining({ question: 'Why?' }) },
    ])
  })

  it('carries on with the resume data after it suspended', async () => {
    const { run, outcomes } = await nestedRunOf(async ({ resumeData, suspend }) =>
      resumeData === undefined ? suspend({ question: 'Why?' }) : { heard: resumeData },
    )

    await run.resume({ resumeData: { answer: 'Because.' } })

    expect(outcomes[1]).toStrictEqual({
      kind: 'finished',
      result: { heard: { answer: 'Because.' } },
    })
  })

  it('gives a resumed step the payload it suspended with', async () => {
    const { run, outcomes } = await nestedRunOf(async ({ suspendData, resumeData, suspend }) =>
      resumeData === undefined ? suspend({ question: 'Why?' }) : { asked: suspendData },
    )

    await run.resume({ resumeData: { answer: 'Because.' } })

    expect(outcomes[1]).toStrictEqual({
      kind: 'finished',
      result: { asked: { question: 'Why?' } },
    })
  })

  it('hands back the reason when it fails', async () => {
    const { outcomes } = await nestedRunOf(async () => {
      throw new NestedStepBroke('The tests are red.')
    })

    expect(outcomes).toStrictEqual([{ kind: 'stopped', reason: 'The tests are red.' }])
  })
  it('hands back that it was cancelled', async () => {
    const { outcomes } = await nestedRunOf(async ({ data }) => data, true)

    expect(outcomes).toStrictEqual([{ kind: 'stopped', reason: 'The run ended as canceled.' }])
  })
})
