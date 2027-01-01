import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import {
  createCanonicalTelemetryFixtures,
  RecordedRunLoader,
} from '@software-factory/execution-telemetry-use-cases'
import {
  MastraSqliteClient,
  MastraSqliteTelemetryStorageClient,
} from '@software-factory/execution-telemetry-use-cases/node'
import { agentPresenceFilePathOf } from '@software-factory/planning-use-cases/node'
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

async function seededTelemetry(): Promise<RecordedRunLoader> {
  const { telemetryDatabasePath } = await seedSandboxIn(temporaryDirectory())
  return new RecordedRunLoader(
    new MastraSqliteTelemetryStorageClient(
      new MastraSqliteClient(telemetryDatabasePath),
      () => true,
      () => new Date().toISOString(),
    ),
  )
}

describe('sandboxPathsIn', () => {
  it('returns the sandbox paths inside the given directory', () => {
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
  it('returns the directory in --sandbox', () => {
    const namedSandboxDirectory = path.join(tmpdir(), 'sf-sandbox-option')
    expect(sandboxDirectoryOf(['--port', '4958', '--sandbox', namedSandboxDirectory])).toBe(
      namedSandboxDirectory,
    )
  })

  it('returns the sandbox of the repository without --sandbox', () => {
    expect(sandboxDirectoryOf([])).toBe(SANDBOX_DIRECTORY)
  })

  it('throws MissingSandboxDirectoryValue when --sandbox has no value', () => {
    expect(() => sandboxDirectoryOf(['--sandbox'])).toThrow(new MissingSandboxDirectoryValue())
  })
})

describe('seedSandboxIn', () => {
  it('creates the artifacts directory, the telemetry database and the issues file', async () => {
    const sandboxDirectory = temporaryDirectory()
    const seeded = await seedSandboxIn(sandboxDirectory)
    expect(existsSync(seeded.artifactsDirectory)).toBe(true)
    expect(existsSync(seeded.telemetryDatabasePath)).toBe(true)
    expect(existsSync(seeded.issuesFilePath)).toBe(true)
  })

  it.each([
    { issueNumber: 407, status: 'completed' },
    { issueNumber: 409, status: 'running' },
    { issueNumber: 411, status: 'suspended' },
    { issueNumber: 412, status: 'queued' },
  ])('seeds the run on issue $issueNumber as $status', async ({ issueNumber, status }) => {
    const { runs } = await (await seededTelemetry()).loadRunSummaries()

    expect(runs.find((run) => run.issueNumber === issueNumber)?.status).toBe(status)
  })

  it('seeds the conversations of the agents that work on issue 411', async () => {
    const { runs } = await (await seededTelemetry()).loadRunSummaries()
    const run = runs.find((candidate) => candidate.issueNumber === 411)

    expect(run?.waitsFor).toMatchObject({ kind: 'question', replies: ['answer'], number: 411 })
    expect(
      run?.conversations.map(({ raisedBy, resolved, number }) => ({ raisedBy, resolved, number })),
    ).toStrictEqual([
      { raisedBy: 'implementer', resolved: false, number: 1 },
      { raisedBy: 'implementer', resolved: false, number: 2 },
      { raisedBy: 'implementer', resolved: true, number: undefined },
      { raisedBy: 'planner', resolved: true, number: undefined },
    ])
  })

  it.each([409, 410, 411, 407])(
    'seeds the steps of the run on issue %i as they are in the example',
    async (issueNumber) => {
      const { runs } = await (await seededTelemetry()).loadRunSummaries()
      const example = createCanonicalTelemetryFixtures().runs.find(
        (run) => run.issueNumber === issueNumber,
      )

      const stopsOf = (run: ExecutionRunSummary | undefined) =>
        run?.steps.map(({ label, findings, fixed }) => ({ label, findings, fixed }))
      expect(stopsOf(runs.find((run) => run.issueNumber === issueNumber))).toStrictEqual(
        stopsOf(example),
      )
    },
  )

  it('seeds what the agent on issue 410 does now', async () => {
    const { runs } = await (await seededTelemetry()).loadRunSummaries()

    expect(runs.find((run) => run.issueNumber === 410)).toMatchObject({
      activity: { doing: 'Running the tests', subject: 'pnpm nx test riviere-cli' },
      worktree: '.factory/worktrees/issue-410-emit-structured-run-logs',
    })
  })

  it('seeds the pull request with the verdicts of the run on issue 409', async () => {
    const { runs } = await (await seededTelemetry()).loadRunSummaries()
    const run = runs.find((candidate) => candidate.issueNumber === 409)

    expect(run?.prNumber).toBe(431)
    expect(run?.verdicts.map((verdict) => `${verdict.reviewer}: ${verdict.status}`)).toStrictEqual([
      'arch: passed',
      'code-review: waiting',
      'bugs: passed',
      'task-check: waiting',
    ])
  })

  it('seeds the token total of the run on issue 409', async () => {
    const { spansAndTokens } = await (await seededTelemetry()).loadRunSpansAndTokens('issue-409-1')

    expect(spansAndTokens?.totalTokens).toBe(157_300)
  })

  it('seeds the tool calls of the run on issue 409', async () => {
    const { toolCalls } = await (await seededTelemetry()).loadRunToolCalls('issue-409-1')

    expect(toolCalls?.totalCalls).toBe(4)
  })

  it('seeds the messages of the agents in the run on issue 409', async () => {
    const { transcripts } = await (await seededTelemetry()).loadRunTranscripts('issue-409-1')

    expect(transcripts?.messages.map((message) => message.agentId)).toStrictEqual([
      'code-review',
      'task-check',
      'implementer',
      'bug-scanner',
      'architecture-review',
    ])
  })

  it('removes the record of the agent that worked in an earlier sandbox', async () => {
    const sandboxDirectory = temporaryDirectory()
    const presenceFilePath = agentPresenceFilePathOf({
      workingDirectory: process.cwd(),
      artifactsDirectory: sandboxPathsIn(sandboxDirectory).artifactsDirectory,
    })
    mkdirSync(path.dirname(presenceFilePath), { recursive: true })
    writeFileSync(presenceFilePath, '{"lastSeenAt":"2026-12-01T09:00:00.000Z"}')

    await seedSandboxIn(sandboxDirectory)

    expect(existsSync(presenceFilePath)).toBe(false)
  })

  it('removes an epic that an earlier sandbox left in the directory', async () => {
    const sandboxDirectory = temporaryDirectory()
    const strayEpicPath = path.join(sandboxPathsIn(sandboxDirectory).artifactsDirectory, 'stray')
    mkdirSync(path.dirname(strayEpicPath), { recursive: true })
    writeFileSync(strayEpicPath, '')
    await seedSandboxIn(sandboxDirectory)
    expect(existsSync(strayEpicPath)).toBe(false)
  })
})
