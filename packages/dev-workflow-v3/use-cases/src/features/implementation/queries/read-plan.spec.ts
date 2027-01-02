import { describe, expect, it } from 'vitest'
import { generated } from '../commands/__fixtures__/agent-test-fixtures'
import {
  factoryIn,
  helpfulModel,
  isTalk,
  startedIn,
  startInput,
} from '../commands/__fixtures__/build-workflow-test-fixtures'
import { WrittenPlanLoader } from '../data-access/runs/written-plan-loader'
import { ReadPlan } from './read-plan'

const waitsForApproval = { ...startInput, planApproval: true }

class IssueNotFound extends Error {}

type Factory = Awaited<ReturnType<typeof factoryIn>>

async function planIn(factory: Factory) {
  const loader = new WrittenPlanLoader(factory.getWorkflow('start-implementation'))
  return (await new ReadPlan(loader).execute({ issueNumber: '455' })).markdown
}

/** A planner whose every plan differs from the one before. */
async function factoryWithPlans(...names: readonly string[]) {
  const left = [...names]
  return await factoryIn({
    generate: async (request) =>
      request.agentId === 'planner' && !isTalk(request)
        ? generated({
            items: [{ name: String(left.shift()), description: 'Do it.' }],
            summary: 'The guard changes.',
            scopeChanges: [],
          })
        : helpfulModel(request),
  })
}

describe('ReadPlan', () => {
  it('returns no text when the issue never had a run', async () => {
    expect(await planIn(await factoryIn())).toBeNull()
  })

  it('returns no text when the run stopped before it had a plan', async () => {
    const factory = await factoryIn({
      loadIssue: async () => {
        throw new IssueNotFound()
      },
    })
    await startedIn(factory, 'issue-455', startInput)

    expect(await planIn(factory)).toBeNull()
  })

  it('returns the plan that waits for approval', async () => {
    const factory = await factoryWithPlans('First plan', 'Second plan')
    const run = await startedIn(factory, 'issue-455', waitsForApproval)
    await run.resume({ resumeData: { kind: 'answer', answer: 'Do it differently.' } })

    expect(await planIn(factory)).toContain('Second plan')
  })

  it('returns the approved plan', async () => {
    const factory = await factoryWithPlans('First plan', 'Second plan')
    const run = await startedIn(factory, 'issue-455', waitsForApproval)
    await run.resume({ resumeData: { kind: 'answer', answer: 'Do it differently.' } })
    await run.resume({ resumeData: { kind: 'approve' } })

    expect(await planIn(factory)).toContain('Second plan')
  })

  it('returns the plan of the newest attempt', async () => {
    const factory = await factoryWithPlans('First attempt', 'Second attempt')
    await startedIn(factory, 'issue-455', startInput)
    await startedIn(factory, 'issue-455-2', startInput)

    expect(await planIn(factory)).toContain('Second attempt')
  })
})
