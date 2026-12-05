import { describe, expect, it } from 'vitest'
import { FixtureTelemetryLoader, ListExecutionRuns } from '../../../index'

describe('ListExecutionRuns', () => {
  it('returns all six fixture runs with anomaly flags on overtime runs', async () => {
    const listRuns = new ListExecutionRuns(new FixtureTelemetryLoader())

    const all = await listRuns.execute({})
    const run409 = all.runs.find((run) => run.runId === 'run-409')

    expect(all.runs).toHaveLength(6)
    expect(run409?.hasAnomaly).toBe(true)
  })

  it('preserves suspended status in listed runs', async () => {
    const listRuns = new ListExecutionRuns(new FixtureTelemetryLoader())

    const all = await listRuns.execute({})
    const run411 = all.runs.find((run) => run.runId === 'run-411')

    expect(run411?.status).toBe('suspended')
  })

  it('filters listed runs by epicSlug', async () => {
    const listRuns = new ListExecutionRuns(new FixtureTelemetryLoader())

    const uxOnly = await listRuns.execute({ epicSlug: 'software-factory-ux' })

    expect(uxOnly.runs).toHaveLength(1)
  })
})
