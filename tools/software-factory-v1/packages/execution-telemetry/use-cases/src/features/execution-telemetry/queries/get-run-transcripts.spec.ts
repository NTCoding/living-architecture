import { ExecutionRunNotFoundError } from '@software-factory/execution-telemetry-domain-model'
import { describe, expect, it } from 'vitest'
import { InMemoryTelemetryStorageClient } from '../data-access/execution-telemetry/in-memory-telemetry-storage-client'
import { RecordedRunLoader } from '../data-access/execution-telemetry/recorded-run-loader'
import { GetRunTranscripts } from './get-run-transcripts'

function createQuery(): GetRunTranscripts {
  return new GetRunTranscripts(new RecordedRunLoader(new InMemoryTelemetryStorageClient()))
}

describe('GetRunTranscripts', () => {
  it('returns the messages of every agent when no agent is requested', async () => {
    const result = await createQuery().execute({ runId: 'run-409' })

    expect(result.transcripts.messages).toHaveLength(5)
  })

  it('returns only the messages of the requested agent', async () => {
    const result = await createQuery().execute({ runId: 'run-409', agentId: 'code-review' })

    expect(result.transcripts.messages.map((message) => message.agentId)).toStrictEqual([
      'code-review',
    ])
  })

  it('returns no messages for a run without recorded transcripts', async () => {
    const result = await createQuery().execute({ runId: 'run-412' })

    expect(result.transcripts.messages).toStrictEqual([])
  })

  it('throws when the requested run does not exist', async () => {
    await expect(createQuery().execute({ runId: 'missing' })).rejects.toThrow(
      new ExecutionRunNotFoundError('missing'),
    )
  })
})
