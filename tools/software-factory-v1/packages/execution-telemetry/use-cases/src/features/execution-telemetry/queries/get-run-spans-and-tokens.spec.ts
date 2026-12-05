import { describe, expect, it } from 'vitest'
import { ExecutionRunNotFoundError } from '@software-factory/execution-telemetry-domain-model'
import { FixtureTelemetryLoader, GetRunSpansAndTokens } from '../../../index'

describe('GetRunSpansAndTokens', () => {
  it('loads span totals for an existing run', async () => {
    const result = await new GetRunSpansAndTokens(new FixtureTelemetryLoader()).execute({
      runId: 'run-409',
    })

    expect(result.spansAndTokens.totalTokens).toBe(56000)
  })

  it('returns empty spans when an existing run has no deep span entries', async () => {
    const result = await new GetRunSpansAndTokens(new FixtureTelemetryLoader()).execute({
      runId: 'run-412',
    })

    expect(result.spansAndTokens.spans).toHaveLength(0)
  })

  it('throws ExecutionRunNotFoundError when the requested run does not exist', async () => {
    await expect(
      new GetRunSpansAndTokens(new FixtureTelemetryLoader()).execute({ runId: 'missing' }),
    ).rejects.toThrow(ExecutionRunNotFoundError)
  })
})
