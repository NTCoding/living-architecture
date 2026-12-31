import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { Mastra } from '@mastra/core'
import { InMemoryStore } from '@mastra/core/storage'
import { listMastraRuns, readMastraRunSteps, resumeMastraRun, startMastraRun } from './mastra-run'
import { createMastraWorkflow } from './mastra-workflow'
import type { MastraStepDeclaration } from './mastra-workflow'

class StepBroke extends Error {}

function workflowWith(run: MastraStepDeclaration['run']) {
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
  return new Mastra({ storage: new InMemoryStore(), workflows: { errand: built } }).getWorkflow(
    'errand',
  )
}

function workflowThatAsks() {
  return workflowWith(async ({ data, resumeData, suspend }) =>
    resumeData === undefined
      ? suspend({ question: 'Which shop?' })
      : { started: data, heard: resumeData },
  )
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
