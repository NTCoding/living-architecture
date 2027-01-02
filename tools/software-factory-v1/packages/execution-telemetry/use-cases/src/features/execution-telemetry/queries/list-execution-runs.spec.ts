import { describe, expect, it } from 'vitest'
import { createCanonicalTelemetryFixtures } from '../data-access/execution-telemetry/canonical-telemetry-fixtures'
import { ExecutionTelemetryLoader } from '../data-access/execution-telemetry/execution-telemetry-loader'
import { ListExecutionRuns } from './list-execution-runs'

const FIXTURES = createCanonicalTelemetryFixtures()

function createQuery(): ListExecutionRuns {
  return new ListExecutionRuns(
    new ExecutionTelemetryLoader({ listRunSummaries: async () => FIXTURES.runs }),
  )
}

describe('ListExecutionRuns', () => {
  it('returns every recorded run when no epic is requested', async () => {
    const { runs } = await createQuery().execute({})

    expect(runs.map((run) => run.runId)).toStrictEqual(FIXTURES.runs.map((run) => run.runId))
  })

  it('returns only the runs of the requested epic', async () => {
    const ofAnotherEpic = FIXTURES.runs.map((run) => ({ ...run, epicSlug: 'eclair-filters' }))
    const query = new ListExecutionRuns(
      new ExecutionTelemetryLoader({
        listRunSummaries: async () => [...FIXTURES.runs, ...ofAnotherEpic],
      }),
    )

    const { runs } = await query.execute({ epicSlug: 'eclair-filters' })

    expect(runs).toStrictEqual(ofAnotherEpic)
  })
})
