import { describe, expect, it } from 'vitest'
import { createCanonicalTelemetryFixtures } from './canonical-telemetry-fixtures'
import { InMemoryTelemetryStorageClient } from './in-memory-telemetry-storage-client'
import { RecordedRunLoader } from './recorded-run-loader'

const FIXTURES = createCanonicalTelemetryFixtures()

function createLoader(): RecordedRunLoader {
  return new RecordedRunLoader(new InMemoryTelemetryStorageClient(FIXTURES))
}

describe('RecordedRunLoader', () => {
  it('loads the summaries of all stored runs', async () => {
    expect(await createLoader().loadRunSummaries()).toStrictEqual({ runs: FIXTURES.runs })
  })

  it('loads the stored spans of a run', async () => {
    expect(await createLoader().loadRunSpansAndTokens('run-409')).toStrictEqual({
      spansAndTokens: FIXTURES.spansByRun['run-409'],
    })
  })

  it('loads the stored tool calls of a run', async () => {
    expect(await createLoader().loadRunToolCalls('run-409')).toStrictEqual({
      toolCalls: FIXTURES.toolCallsByRun['run-409'],
    })
  })

  it('loads the messages of all agents when no agent is given', async () => {
    expect(await createLoader().loadRunTranscripts('run-409')).toStrictEqual({
      transcripts: FIXTURES.transcriptsByRun['run-409'],
    })
  })

  it('loads only the messages of the given agent', async () => {
    const { transcripts } = await createLoader().loadRunTranscripts('run-409', 'code-review')

    expect(transcripts?.messages.map((message) => message.agentId)).toStrictEqual(['code-review'])
  })

  it('has no transcripts of an agent in an unknown run', async () => {
    expect(await createLoader().loadRunTranscripts('missing', 'code-review')).toStrictEqual({
      transcripts: null,
    })
  })
})
