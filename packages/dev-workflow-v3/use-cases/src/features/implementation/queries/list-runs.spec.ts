import { describe, expect, it } from 'vitest'
import {
  factoryIn,
  startedIn,
  startInput,
} from '../commands/__fixtures__/build-workflow-test-fixtures'
import { RunsLoader } from '../data-access/runs/runs-loader'
import { ListRuns } from './list-runs'

/** An attempt that a newer one replaced, the newer one and a run that waits for its plan. */
async function threeRuns(onlyWaiting: boolean) {
  const factory = await factoryIn()
  await startedIn(factory, 'issue-455', { ...startInput, planApproval: true })
  await startedIn(factory, 'issue-455-2', startInput)
  await startedIn(factory, 'issue-456', { ...startInput, planApproval: true })
  const loader = new RunsLoader(
    [factory.getWorkflow('start-implementation'), factory.getWorkflow('review-pull-request')],
    () => false,
  )
  return (await new ListRuns(loader).execute({ onlyWaiting })).runs
}

describe('ListRuns', () => {
  it('returns every run with its status', async () => {
    const runs = await threeRuns(false)

    expect(runs.map(({ runId, status }) => [runId, status])).toStrictEqual([
      ['issue-455', 'suspended'],
      ['issue-455-2', 'success'],
      ['issue-456', 'suspended'],
    ])
  })

  it('leaves out the runs that nobody has to continue', async () => {
    const runs = await threeRuns(true)

    expect(runs.map(({ runId }) => runId)).toStrictEqual(['issue-456'])
  })

  it('returns what a run waits for', async () => {
    const [run] = await threeRuns(true)

    expect(run).toMatchObject({ number: 456, waitsFor: 'plan' })
  })

  it('returns no number for a run that somebody started outside the factory', async () => {
    const factory = await factoryIn()
    await startedIn(factory, '3f0c', startInput)

    const { runs } = await new ListRuns(
      new RunsLoader([factory.getWorkflow('start-implementation')], () => false),
    ).execute({ onlyWaiting: false })

    expect(runs[0]?.number).toBeNull()
  })
})
