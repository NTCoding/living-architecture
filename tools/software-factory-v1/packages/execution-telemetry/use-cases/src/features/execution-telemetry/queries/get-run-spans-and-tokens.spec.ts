import { ExecutionRunNotFoundError } from '@software-factory/execution-telemetry-domain-model'
import { describe, expect, it } from 'vitest'
import { InMemoryTelemetryStorageClient } from '../data-access/execution-telemetry/in-memory-telemetry-storage-client'
import { RecordedRunLoader } from '../data-access/execution-telemetry/recorded-run-loader'
import { GetRunSpansAndTokens } from './get-run-spans-and-tokens'

function createQuery(): GetRunSpansAndTokens {
  return new GetRunSpansAndTokens(new RecordedRunLoader(new InMemoryTelemetryStorageClient()))
}

describe('GetRunSpansAndTokens', () => {
  it('returns the total tokens of the requested run', async () => {
    const result = await createQuery().execute({ runId: 'run-409' })

    expect(result.spansAndTokens.totalTokens).toBe(157300)
  })

  it('returns no spans for a run without recorded spans', async () => {
    const result = await createQuery().execute({ runId: 'run-412' })

    expect(result.spansAndTokens.spans).toStrictEqual([])
  })

  it('throws when the requested run does not exist', async () => {
    await expect(createQuery().execute({ runId: 'missing' })).rejects.toThrow(
      new ExecutionRunNotFoundError('missing'),
    )
  })
})
