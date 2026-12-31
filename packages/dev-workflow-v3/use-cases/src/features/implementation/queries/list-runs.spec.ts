import { describe, expect, it } from 'vitest'
import {
  factoryIn,
  startedIn,
  startInput,
} from '../commands/__fixtures__/build-workflow-test-fixtures'
import { RunsLoader } from '../data-access/runs/runs-loader'
import { ListRuns } from './list-runs'

/** One run that waits for the approval of its plan and one that went straight through. */
async function twoRuns(onlyWaiting: boolean) {
  const factory = await factoryIn()
  await startedIn(factory, 'issue-455', { ...startInput, approvals: true })
  await startedIn(factory, 'issue-455-2', startInput)
  const loader = new RunsLoader([
    factory.getWorkflow('start-implementation'),
    factory.getWorkflow('review-pull-request'),
  ])
  return (await new ListRuns(loader).execute({ onlyWaiting })).runs
}

describe('ListRuns', () => {
  it('returns every run with its status', async () => {
    const runs = await twoRuns(false)

    expect(runs.map(({ runId, status }) => [runId, status])).toStrictEqual([
      ['issue-455', 'suspended'],
      ['issue-455-2', 'success'],
    ])
  })

  it('leaves out the runs that nobody has to continue', async () => {
    const runs = await twoRuns(true)

    expect(runs.map(({ runId }) => runId)).toStrictEqual(['issue-455'])
  })

  it('returns what a run waits for', async () => {
    const [run] = await twoRuns(true)

    expect(run).toMatchObject({ number: 455, waitsFor: 'plan' })
  })

  it('returns no number for a run that somebody started outside the factory', async () => {
    const factory = await factoryIn()
    await startedIn(factory, '3f0c', startInput)

    const { runs } = await new ListRuns(
      new RunsLoader([factory.getWorkflow('start-implementation')]),
    ).execute({ onlyWaiting: false })

    expect(runs[0]?.number).toBeNull()
  })
})
