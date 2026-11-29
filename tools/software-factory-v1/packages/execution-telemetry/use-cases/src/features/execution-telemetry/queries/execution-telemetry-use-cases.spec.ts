import { describe, expect, it } from 'vitest'
import { ExecutionRunNotFoundError } from '@software-factory/execution-telemetry-domain-model'
import {
  FixtureTelemetryAdapter,
  GetRunSpansAndTokens,
  GetRunToolCalls,
  GetRunTranscripts,
  ListExecutionRuns,
} from '../../../index'

describe('execution-telemetry use cases', () => {
  it('lists runs with anomaly classification and filters by epicSlug', async () => {
    const adapter = new FixtureTelemetryAdapter()
    const listRuns = new ListExecutionRuns(adapter)

    const all = await listRuns.execute({})
    const uxOnly = await listRuns.execute({ epicSlug: 'software-factory-ux' })
    const run409 = all.runs.find((run) => run.runId === 'run-409')
    const run411 = all.runs.find((run) => run.runId === 'run-411')

    expect(all.runs).toHaveLength(6)
    expect(uxOnly.runs).toHaveLength(1)
    expect(run409?.hasAnomaly).toBe(true)
    expect(run411?.status).toBe('suspended')
  })

  it('loads spans, tool calls, and transcripts lazily for existing runs', async () => {
    const adapter = new FixtureTelemetryAdapter()
    const spans = await new GetRunSpansAndTokens(adapter).execute({ runId: 'run-409' })
    const calls = await new GetRunToolCalls(adapter).execute({ runId: 'run-409' })
    const allMessages = await new GetRunTranscripts(adapter).execute({ runId: 'run-409' })
    const reviewerOnly = await new GetRunTranscripts(adapter).execute({
      runId: 'run-409',
      agentId: 'code-review',
    })

    expect(spans.spansAndTokens.totalTokens).toBe(56000)
    expect(calls.toolCalls.totalCalls).toBe(47)
    expect(allMessages.transcripts.messages).toHaveLength(2)
    expect(reviewerOnly.transcripts.messages).toHaveLength(1)
  })

  it('returns empty deep telemetry collections when run exists without fixture entries', async () => {
    const adapter = new FixtureTelemetryAdapter()
    const spans = await new GetRunSpansAndTokens(adapter).execute({ runId: 'run-412' })
    const calls = await new GetRunToolCalls(adapter).execute({ runId: 'run-412' })
    const transcripts = await new GetRunTranscripts(adapter).execute({ runId: 'run-412' })

    expect(spans.spansAndTokens.spans).toHaveLength(0)
    expect(calls.toolCalls.calls).toHaveLength(0)
    expect(transcripts.transcripts.messages).toHaveLength(0)
  })

  it('throws ExecutionRunNotFoundError when deep telemetry is requested for missing run', async () => {
    const adapter = new FixtureTelemetryAdapter()

    await expect(new GetRunSpansAndTokens(adapter).execute({ runId: 'missing' })).rejects.toThrow(
      ExecutionRunNotFoundError,
    )
    await expect(new GetRunToolCalls(adapter).execute({ runId: 'missing' })).rejects.toThrow(
      ExecutionRunNotFoundError,
    )
    await expect(new GetRunTranscripts(adapter).execute({ runId: 'missing' })).rejects.toThrow(
      ExecutionRunNotFoundError,
    )
  })
})
