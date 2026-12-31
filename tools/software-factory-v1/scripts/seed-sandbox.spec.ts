import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { RecordedRunLoader } from '@software-factory/execution-telemetry-use-cases'
import {
  MastraSqliteClient,
  MastraSqliteTelemetryStorageClient,
} from '@software-factory/execution-telemetry-use-cases/node'
import {
  MissingSandboxDirectoryValue,
  SANDBOX_DIRECTORY,
  sandboxDirectoryOf,
  sandboxPathsIn,
  seedSandboxIn,
} from './seed-sandbox'

function temporaryDirectory(): string {
  return mkdtempSync(path.join(tmpdir(), 'sf-seed-sandbox-'))
}

describe('sandboxPathsIn', () => {
  it('resolves all sandbox file paths inside the given root directory', () => {
    const sandboxDirectory = path.join(tmpdir(), 'sf-sandbox-option')
    expect(sandboxPathsIn(sandboxDirectory)).toStrictEqual({
      factoryDirectory: path.join(sandboxDirectory, '.factory'),
      artifactsDirectory: path.join(sandboxDirectory, 'artifacts/planning/PRDs'),
      telemetryDatabasePath: path.join(sandboxDirectory, '.factory/mastra.db'),
      issuesFilePath: path.join(sandboxDirectory, '.factory/issues.json'),
    })
  })
})

describe('sandboxDirectoryOf', () => {
  it('reads the directory a run names', () => {
    const namedSandboxDirectory = path.join(tmpdir(), 'sf-sandbox-option')
    expect(sandboxDirectoryOf(['--port', '4958', '--sandbox', namedSandboxDirectory])).toBe(
      namedSandboxDirectory,
    )
  })

  it('keeps the fixed sandbox of the repository when the run names none', () => {
    expect(sandboxDirectoryOf([])).toBe(SANDBOX_DIRECTORY)
  })

  it('refuses a sandbox flag left without a directory', () => {
    expect(() => sandboxDirectoryOf(['--sandbox'])).toThrow(new MissingSandboxDirectoryValue())
  })
})

describe('seedSandboxIn', () => {
  it('creates sandbox artifacts directory, telemetry database, with fixture issues file', () => {
    const sandboxDirectory = temporaryDirectory()
    const seeded = seedSandboxIn(sandboxDirectory)
    expect(existsSync(seeded.artifactsDirectory)).toBe(true)
    expect(existsSync(seeded.telemetryDatabasePath)).toBe(true)
    expect(existsSync(seeded.issuesFilePath)).toBe(true)
  })

  it('seeds what the agents of the run on issue 409 did', async () => {
    const seeded = seedSandboxIn(temporaryDirectory())
    const telemetry = new RecordedRunLoader(
      new MastraSqliteTelemetryStorageClient(new MastraSqliteClient(seeded.telemetryDatabasePath)),
    )

    const { spansAndTokens } = await telemetry.loadRunSpansAndTokens('issue-409-1')
    const { toolCalls } = await telemetry.loadRunToolCalls('issue-409-1')
    const { transcripts } = await telemetry.loadRunTranscripts('issue-409-1')

    expect(spansAndTokens?.totalTokens).toBe(56_000)
    expect(toolCalls?.totalCalls).toBe(3)
    expect(transcripts?.messages.map((message) => message.agentId)).toStrictEqual([
      'code-review',
      'implementer',
    ])
  })

  it('seeds the directory from scratch, so no epic of an earlier sandbox is left behind', () => {
    const sandboxDirectory = temporaryDirectory()
    const strayEpicPath = path.join(sandboxPathsIn(sandboxDirectory).artifactsDirectory, 'stray')
    mkdirSync(path.dirname(strayEpicPath), { recursive: true })
    writeFileSync(strayEpicPath, '')
    seedSandboxIn(sandboxDirectory)
    expect(existsSync(strayEpicPath)).toBe(false)
  })
})
