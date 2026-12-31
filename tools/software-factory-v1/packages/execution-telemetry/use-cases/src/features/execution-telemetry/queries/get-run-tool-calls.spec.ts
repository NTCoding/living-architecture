import { ExecutionRunNotFoundError } from '@software-factory/execution-telemetry-domain-model'
import { describe, expect, it } from 'vitest'
import { InMemoryTelemetryStorageClient } from '../data-access/execution-telemetry/in-memory-telemetry-storage-client'
import { RecordedRunLoader } from '../data-access/execution-telemetry/recorded-run-loader'
import { GetRunToolCalls } from './get-run-tool-calls'

function createQuery(): GetRunToolCalls {
  return new GetRunToolCalls(new RecordedRunLoader(new InMemoryTelemetryStorageClient()))
}

describe('GetRunToolCalls', () => {
  it('returns the number of tool calls of the requested run', async () => {
    const result = await createQuery().execute({ runId: 'run-409' })

    expect(result.toolCalls.totalCalls).toBe(47)
  })

  it('returns no calls for a run without recorded tool calls', async () => {
    const result = await createQuery().execute({ runId: 'run-412' })

    expect(result.toolCalls.calls).toStrictEqual([])
  })

  it('throws when the requested run does not exist', async () => {
    await expect(createQuery().execute({ runId: 'missing' })).rejects.toThrow(
      new ExecutionRunNotFoundError('missing'),
    )
  })
})
