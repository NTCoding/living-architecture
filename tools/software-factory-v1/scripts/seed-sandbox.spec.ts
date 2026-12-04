import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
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
  it('keeps the epics, the telemetry and the fixture issues inside the sandbox it was given', () => {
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
  it('writes the epics, the telemetry and the fixture issues into the directory it was given', () => {
    const sandboxDirectory = temporaryDirectory()
    const seeded = seedSandboxIn(sandboxDirectory)
    expect(existsSync(seeded.artifactsDirectory)).toBe(true)
    expect(existsSync(seeded.telemetryDatabasePath)).toBe(true)
    expect(existsSync(seeded.issuesFilePath)).toBe(true)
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
