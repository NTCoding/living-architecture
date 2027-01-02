import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { createPlannedMastraWorkflow } from './planned-workflow'
import type { MastraStepTurn } from './planned-workflow'

const stateSchema = z.object({ count: z.number() })

const collect = {
  id: 'collect',
  inputSchema: stateSchema,
  outputSchema: stateSchema,
  suspendSchema: null,
  resumeSchema: null,
  retries: null,
  scoreWith: null,
  run: async ({ data }: { readonly data: unknown }) => data,
}

function stage(turn: Partial<MastraStepTurn> = {}) {
  return {
    kind: 'one',
    step: { id: 'collect', isLooped: false, atOnce: null, ...turn },
  } as const
}

const planned = {
  id: 'counting',
  stages: [stage()],
  loopUntil: null,
  onFailure: null,
  onOutcome: null,
  steps: [collect],
}

describe('createPlannedMastraWorkflow', () => {
  it('gives the workflow its name', () => {
    expect(createPlannedMastraWorkflow(planned).id).toBe('counting')
  })

  it('rejects a workflow without any steps', () => {
    expect(() => createPlannedMastraWorkflow({ ...planned, steps: [] })).toThrow(
      'The workflow counting has a step with no behaviour.',
    )
  })

  it('rejects a step in the order that has no behaviour', () => {
    const stages = [stage(), stage({ id: 'report' })]

    expect(() => createPlannedMastraWorkflow({ ...planned, stages })).toThrow(
      'The workflow report has a step with no behaviour.',
    )
  })

  it('rejects a looped step when nothing says when the loop ends', () => {
    const stages = [stage({ isLooped: true })]

    expect(() => createPlannedMastraWorkflow({ ...planned, stages })).toThrow(
      'The step collect loops but the workflow does not say when the loop ends.',
    )
  })

  it('scores a step that says how its work should be judged', async () => {
    const workflow = createPlannedMastraWorkflow(
      { ...planned, steps: [{ ...collect, scoreWith: () => 1 }] },
      { shareOfRuns: 1 },
    )

    expect(Object.keys(await workflow.listScorers())).toStrictEqual(['collect-quality'])
  })
})
