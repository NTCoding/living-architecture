import { describe, expect, it } from 'vitest'
import { ExecutionRunNotFoundError } from '@software-factory/execution-telemetry-domain-model'
import { FixtureTelemetryLoader, GetRunTranscripts } from '../../../index'

describe('GetRunTranscripts', () => {
  it('loads all transcript messages for an existing run', async () => {
    const result = await new GetRunTranscripts(new FixtureTelemetryLoader()).execute({
      runId: 'run-409',
    })

    expect(result.transcripts.messages).toHaveLength(2)
  })

  it('filters transcript messages by agentId when specified', async () => {
    const result = await new GetRunTranscripts(new FixtureTelemetryLoader()).execute({
      runId: 'run-409',
      agentId: 'code-review',
    })

    expect(result.transcripts.messages).toHaveLength(1)
  })

  it('returns empty messages when an existing run has no transcript entries', async () => {
    const result = await new GetRunTranscripts(new FixtureTelemetryLoader()).execute({
      runId: 'run-412',
    })

    expect(result.transcripts.messages).toHaveLength(0)
  })

  it('throws ExecutionRunNotFoundError when the requested run does not exist', async () => {
    await expect(
      new GetRunTranscripts(new FixtureTelemetryLoader()).execute({ runId: 'missing' }),
    ).rejects.toThrow(ExecutionRunNotFoundError)
  })
})
