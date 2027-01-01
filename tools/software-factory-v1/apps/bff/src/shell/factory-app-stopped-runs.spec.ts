import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it, onTestFinished } from 'vitest'
import { z } from 'zod'
import { openFactoryFixture, parseJsonBody } from './__fixtures__/factory-fixture'
import { createFactoryApp } from './factory-app'

const runsSchema = z.array(
  z.object({ runId: z.string(), status: z.string(), waitsFor: z.unknown().optional() }),
)

/** The tables of Mastra that the page reads, with one run that was recorded as running. */
function recordRunningRun(databasePath: string): void {
  const database = new DatabaseSync(databasePath)
  database.exec(`
    create table mastra_workflow_snapshot (
      workflow_name text, run_id text, snapshot text, createdAt text, updatedAt text
    );
    create table mastra_ai_spans (
      spanId text, parentSpanId text, traceId text, runId text, spanType text, name text,
      startedAt text, endedAt text, threadId text, entityName text, attributes text, input text,
      output text
    );
    create table mastra_messages (
      id text, thread_id text, content text, role text, type text, createdAt text
    );
    insert into mastra_workflow_snapshot values (
      'start-implementation', 'issue-503', '{"status":"running","context":{}}',
      '2026-11-29T10:00:00.000Z', '2026-11-29T10:05:00.000Z'
    );
  `)
  database.close()
}

async function runWithLock(lock: 'taken' | 'released'): Promise<unknown> {
  const fixture = await openFactoryFixture()
  const runLocksDirectory = path.join(fixture.directory, 'locks')
  mkdirSync(runLocksDirectory)
  recordRunningRun(fixture.telemetryDatabasePath)
  const worker = new DatabaseSync(path.join(runLocksDirectory, '503.lock'))
  worker.exec('begin exclusive')
  if (lock === 'released') {
    worker.close()
  } else {
    onTestFinished(() => {
      worker.close()
    })
  }
  const { app } = createFactoryApp({ ...fixture.options, runLocksDirectory })
  const [run] = await parseJsonBody(runsSchema, await app.request('/api/runs'))
  return run
}

describe('createFactoryApp runs whose process may be gone', () => {
  it('shows a run as queued while a process works on it', async () => {
    expect(await runWithLock('taken')).toStrictEqual({ runId: 'issue-503', status: 'queued' })
  })

  it('lets the person continue a run whose process is gone', async () => {
    expect(await runWithLock('released')).toMatchObject({
      status: 'suspended',
      waitsFor: { kind: 'stopped', replies: ['continue'], number: 503, runId: 'issue-503' },
    })
  })
})
