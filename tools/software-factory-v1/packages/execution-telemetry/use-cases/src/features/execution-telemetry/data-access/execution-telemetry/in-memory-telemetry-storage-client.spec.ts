import { describe, expect, it } from 'vitest'
import { createCanonicalTelemetryFixtures } from './canonical-telemetry-fixtures'
import { InMemoryTelemetryStorageClient } from './in-memory-telemetry-storage-client'

const FIXTURES = createCanonicalTelemetryFixtures()

describe('InMemoryTelemetryStorageClient', () => {
  it('contains the canonical runs when no seed is given', async () => {
    expect(await new InMemoryTelemetryStorageClient().listRunSummaries()).toStrictEqual(
      FIXTURES.runs,
    )
  })

  it('contains only the runs of the given seed', async () => {
    const storage = new InMemoryTelemetryStorageClient({ ...FIXTURES, runs: [] })

    expect(await storage.listRunSummaries()).toStrictEqual([])
  })

  it('returns the recorded details of a run', async () => {
    const storage = new InMemoryTelemetryStorageClient(FIXTURES)

    expect(await storage.getRunSpansAndTokens('run-409')).toBe(FIXTURES.spansByRun['run-409'])
    expect(await storage.getRunToolCalls('run-409')).toBe(FIXTURES.toolCallsByRun['run-409'])
    expect(await storage.getRunTranscripts('run-409')).toBe(FIXTURES.transcriptsByRun['run-409'])
  })

  it('returns empty details for a run without recorded details', async () => {
    const storage = new InMemoryTelemetryStorageClient(FIXTURES)

    expect(await storage.getRunSpansAndTokens('run-412')).toStrictEqual({
      runId: 'run-412',
      totalTokens: 0,
      spans: [],
    })
    expect(await storage.getRunToolCalls('run-412')).toStrictEqual({
      runId: 'run-412',
      totalCalls: 0,
      calls: [],
    })
    expect(await storage.getRunTranscripts('run-412')).toStrictEqual({
      runId: 'run-412',
      messages: [],
    })
  })

  it('returns null for an unknown run', async () => {
    const storage = new InMemoryTelemetryStorageClient(FIXTURES)

    expect(await storage.getRunSpansAndTokens('missing')).toBeNull()
    expect(await storage.getRunToolCalls('missing')).toBeNull()
    expect(await storage.getRunTranscripts('missing')).toBeNull()
  })
})
