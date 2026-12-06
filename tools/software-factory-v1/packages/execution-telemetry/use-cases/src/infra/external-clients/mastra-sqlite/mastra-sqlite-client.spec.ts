import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { MastraSqliteClient } from './mastra-sqlite-client'
import { MastraSqliteReadError } from './mastra-sqlite-error'
import { parseMastraMessageText, parseMastraSpanLabel } from './mastra-sqlite-model'
import {
  SandboxDatabase,
  removeSandboxes,
} from '../../../features/execution-telemetry/data-access/execution-telemetry/__fixtures__/mastra-sqlite-sandbox'

afterEach(removeSandboxes)

describe('MastraSqliteClient', () => {
  it('returns empty results when the database file does not exist', async () => {
    const sandbox = new SandboxDatabase()

    expect((await sandbox.loader.loadRunSummaries()).runs).toStrictEqual([])
    expect((await sandbox.loader.loadRunSpansAndTokens('any')).spansAndTokens).toBeNull()
    expect((await sandbox.loader.loadRunToolCalls('any')).toolCalls).toBeNull()
    expect((await sandbox.loader.loadRunTranscripts('any')).transcripts).toBeNull()
  })

  it('throws a read error when the database file is not a SQLite database', async () => {
    const sandbox = new SandboxDatabase()
    writeFileSync(path.join(sandbox.directory, 'mastra.db'), 'this is not sqlite')

    await expect(sandbox.loader.loadRunSummaries()).rejects.toThrow(MastraSqliteReadError)
  })

  it('throws a read error when the database path is a directory', async () => {
    const sandbox = new SandboxDatabase()
    const client = new MastraSqliteClient(sandbox.directory)

    expect(() => client.listWorkflowRuns('start-implementation')).toThrow(MastraSqliteReadError)
  })

  it('closes the database only once even when close is called twice', async () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed([], [], [])
    const client = new MastraSqliteClient(sandbox.path)

    client.listWorkflowRuns('start-implementation')
    client.close()
    client.close()

    expect(client.listWorkflowRuns('start-implementation')).toStrictEqual([])
  })
})

describe('parseMastraSpanLabel', () => {
  it('returns the quoted label of a Mastra span name', () => {
    expect(parseMastraSpanLabel("workflow step: 'load-issue'")).toBe('load-issue')
  })

  it('returns the whole name when it holds no quoted label', () => {
    expect(parseMastraSpanLabel('workflow run')).toBe('workflow run')
  })
})

describe('parseMastraMessageText', () => {
  it('returns the text of the parts of a v2 message', () => {
    const content = JSON.stringify({
      format: 2,
      parts: [
        { type: 'text', text: 'first' },
        { type: 'text', text: 'second' },
      ],
    })

    expect(
      parseMastraMessageText({
        messageId: 'm1',
        threadId: 'issue-501-planner',
        role: 'assistant',
        contentType: 'v2',
        content,
        createdAt: '2026-10-26T19:01:00.000Z',
      }),
    ).toBe('first\n\nsecond')
  })
})
