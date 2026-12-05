import { describe, expect, it } from 'vitest'
import { ExecutionRunNotFoundError } from '@software-factory/execution-telemetry-domain-model'
import { FixtureTelemetryLoader, GetRunToolCalls } from '../../../index'

describe('GetRunToolCalls', () => {
  it('loads tool call totals for an existing run', async () => {
    const result = await new GetRunToolCalls(new FixtureTelemetryLoader()).execute({
      runId: 'run-409',
    })

    expect(result.toolCalls.totalCalls).toBe(47)
  })

  it('returns empty calls when an existing run has no tool call entries', async () => {
    const result = await new GetRunToolCalls(new FixtureTelemetryLoader()).execute({
      runId: 'run-412',
    })

    expect(result.toolCalls.calls).toHaveLength(0)
  })

  it('throws ExecutionRunNotFoundError when the requested run does not exist', async () => {
    await expect(
      new GetRunToolCalls(new FixtureTelemetryLoader()).execute({ runId: 'missing' }),
    ).rejects.toThrow(ExecutionRunNotFoundError)
  })
})
