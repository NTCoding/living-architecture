import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { Mastra } from '@mastra/core'
import { InMemoryStore } from '@mastra/core/storage'
import {
  listMastraRuns,
  readMastraRunSteps,
  restartMastraRun,
  resumeMastraRun,
  resumeNestedMastraRun,
  startMastraRun,
  startNestedMastraRun,
} from './mastra-run'
import { createMastraWorkflow } from './mastra-workflow'
import type { MastraStepDeclaration } from './mastra-workflow'

class StepBroke extends Error {}

function workflowWith(run: MastraStepDeclaration['run'], storage = new InMemoryStore()) {
  const built = createMastraWorkflow({
    id: 'errand',
    inputSchema: z.unknown(),
    outputSchema: z.unknown(),
    entries: [
      {
        kind: 'one',
        step: {
          id: 'do-it',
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
  return new Mastra({ storage, workflows: { errand: built } }).getWorkflow('errand')
}

function workflowThatAsks() {
  return workflowWith(async ({ data, resumeData, suspend }) =>
    resumeData === undefined
      ? suspend({ question: 'Which shop?' })
      : { started: data, heard: resumeData },
  )
}

const firstWait = { question: 'Which shop?' }

/** A run that waits with a question and then works on the answer until its process is gone. */
async function runLostAfterTheAnswer(storage: InMemoryStore): Promise<void> {
  await new Promise<void>((resolve) => {
    const workflow = workflowWith(async ({ resumeData, suspend }) => {
      if (resumeData === undefined) return await suspend(firstWait)
      resolve()
      return await new Promise(() => undefined)
    }, storage)
    void startMastraRun(workflow, { runId: 'errand-1', input: { item: 'milk' } }).then(
      async () =>
        await resumeMastraRun(workflow, {
          runId: 'errand-1',
          resumeData: { answer: 'The baker.' },
        }),
    )
  })
}

/** What another process does with the same step. */
function workflowThatHears(storage: InMemoryStore) {
  return workflowWith(
    async ({ data, resumeData }) => ({ started: data, heard: resumeData }),
    storage,
  )
}

const heardTheAnswer = {
  kind: 'finished',
  result: { started: { item: 'milk' }, heard: { answer: 'The baker.' } },
}

describe('startMastraRun', () => {
  it('returns the result of a run that finishes', async () => {
    const outcome = await startMastraRun(
      workflowWith(async ({ data }) => data),
      { runId: 'errand-1', input: { item: 'milk' } },
    )

    expect(outcome).toStrictEqual({ kind: 'finished', result: { item: 'milk' } })
  })

  it('returns what a suspended run waits for', async () => {
    const outcome = await startMastraRun(workflowThatAsks(), { runId: 'errand-1', input: {} })

    expect(outcome).toStrictEqual({
      kind: 'suspended',
      payload: expect.objectContaining({ question: 'Which shop?' }),
    })
  })

  it('returns the reason of a run that fails', async () => {
    const outcome = await startMastraRun(
      workflowWith(async () => {
        throw new StepBroke('The shop is closed.')
      }),
      { runId: 'errand-1', input: {} },
    )

    expect(outcome).toStrictEqual({ kind: 'stopped', reason: 'The shop is closed.' })
  })
})

describe('resumeMastraRun', () => {
  it('hands the resume data to the step that waits', async () => {
    const workflow = workflowThatAsks()
    await startMastraRun(workflow, { runId: 'errand-1', input: { item: 'milk' } })

    const outcome = await resumeMastraRun(workflow, {
      runId: 'errand-1',
      resumeData: { answer: 'The baker.' },
    })

    expect(outcome).toStrictEqual({
      kind: 'finished',
      result: { started: { item: 'milk' }, heard: { answer: 'The baker.' } },
    })
  })
})

describe('restartMastraRun', () => {
  it('repeats the step that lost its process with the same input and reply', async () => {
    const storage = new InMemoryStore()
    await runLostAfterTheAnswer(storage)

    expect(await restartMastraRun(workflowThatHears(storage), { runId: 'errand-1' })).toStrictEqual(
      heardTheAnswer,
    )
  })
})

describe('startNestedMastraRun', () => {
  const request = { runId: 'errand-1', input: { item: 'milk' } }

  it('starts a run that never started', async () => {
    const outcome = await startNestedMastraRun(
      workflowWith(async ({ data }) => data),
      request,
    )

    expect(outcome).toStrictEqual({ kind: 'finished', result: { item: 'milk' } })
  })

  it('starts a run that lost its process before the first step', async () => {
    const workflow = workflowWith(async ({ data }) => data)
    await workflow.createRun({ runId: 'errand-1' })

    expect(await startNestedMastraRun(workflow, request)).toStrictEqual({
      kind: 'finished',
      result: { item: 'milk' },
    })
  })

  it('returns the result of a run that already finished', async () => {
    const finishedOnce: unknown[] = []
    const workflow = workflowWith(async () => finishedOnce.push('worked'))
    await startNestedMastraRun(workflow, request)

    expect(await startNestedMastraRun(workflow, request)).toStrictEqual({
      kind: 'finished',
      result: 1,
    })
  })

  it('returns what a run that already waits is waiting for', async () => {
    const workflow = workflowThatAsks()
    await startNestedMastraRun(workflow, request)

    expect(await startNestedMastraRun(workflow, request)).toStrictEqual({
      kind: 'suspended',
      payload: expect.objectContaining(firstWait),
    })
  })
})

describe('resumeNestedMastraRun', () => {
  const reply = {
    runId: 'errand-1',
    resumeData: { answer: 'The baker.' },
    answered: firstWait,
  }

  it('passes the reply on to the run that waits for it', async () => {
    const workflow = workflowThatAsks()
    await startMastraRun(workflow, { runId: 'errand-1', input: { item: 'milk' } })

    expect(await resumeNestedMastraRun(workflow, reply)).toStrictEqual(heardTheAnswer)
  })

  it('carries on with a run that lost its process after it heard the reply', async () => {
    const storage = new InMemoryStore()
    await runLostAfterTheAnswer(storage)

    expect(await resumeNestedMastraRun(workflowThatHears(storage), reply)).toStrictEqual(
      heardTheAnswer,
    )
  })

  it('does not reply to the next question with the same words', async () => {
    const workflow = workflowWith(async ({ resumeData, suspend }) =>
      suspend(resumeData === undefined ? firstWait : { question: 'Which bread?' }),
    )
    await startMastraRun(workflow, { runId: 'errand-1', input: {} })
    await resumeNestedMastraRun(workflow, reply)

    expect(await resumeNestedMastraRun(workflow, reply)).toStrictEqual({
      kind: 'suspended',
      payload: expect.objectContaining({ question: 'Which bread?' }),
    })
  })
})

describe('listMastraRuns', () => {
  it('returns nothing before the first run', async () => {
    expect(await listMastraRuns(workflowThatAsks())).toStrictEqual([])
  })

  it('returns what the run started with', async () => {
    const workflow = workflowThatAsks()
    await startMastraRun(workflow, { runId: 'errand-1', input: { item: 'milk' } })

    expect(await listMastraRuns(workflow)).toMatchObject([
      { workflowId: 'errand', runId: 'errand-1', status: 'suspended', input: { item: 'milk' } },
    ])
  })

  it('returns what the run waits for', async () => {
    const workflow = workflowThatAsks()
    await startMastraRun(workflow, { runId: 'errand-1', input: {} })

    const [run] = await listMastraRuns(workflow)

    expect(run?.suspendPayload).toMatchObject({ question: 'Which shop?' })
  })

  it('returns nothing to wait for when the run finished', async () => {
    const workflow = workflowWith(async ({ data }) => data)
    await startMastraRun(workflow, { runId: 'errand-1', input: { item: 'milk' } })

    const [run] = await listMastraRuns(workflow)

    expect(run?.suspendPayload).toBeNull()
  })

  it('returns the output of a step', async () => {
    const workflow = workflowWith(async ({ data }) => data)
    await startMastraRun(workflow, { runId: 'errand-1', input: { item: 'milk' } })

    const [run] = await listMastraRuns(workflow)

    expect(run?.steps).toMatchObject([{ id: 'do-it', output: { item: 'milk' } }])
  })
})

describe('readMastraRunSteps', () => {
  it('returns no steps for a run that never started', async () => {
    expect(await readMastraRunSteps(workflowThatAsks(), 'errand-1')).toStrictEqual([])
  })

  it('returns the status of a step', async () => {
    const workflow = workflowThatAsks()
    await startMastraRun(workflow, { runId: 'errand-1', input: {} })

    expect(await readMastraRunSteps(workflow, 'errand-1')).toMatchObject([
      { id: 'do-it', status: 'suspended' },
    ])
  })
})
