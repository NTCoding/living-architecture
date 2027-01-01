import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  MastraSqliteClient,
  MastraSqliteTelemetryStorageClient,
} from '@software-factory/execution-telemetry-use-cases/node'
import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import { describe, expect, it, onTestFinished } from 'vitest'
import { seedSandboxIn } from './seed-sandbox'
import { runStandInFactory } from './stand-in-factory'
import { StandInFactoryError } from './stand-in-factory-runs'

const SETTINGS = ['--model=demo/model', '--observer-model=demo/observer', '--thinking=low']

interface StandInFactoryUnderTest {
  readonly run: (...argv: readonly string[]) => Promise<number>
  readonly runOf: (issueNumber: number) => Promise<ExecutionRunSummary | undefined>
  readonly printed: readonly string[]
}

async function standInFactory(): Promise<StandInFactoryUnderTest> {
  const sandbox = mkdtempSync(path.join(tmpdir(), 'stand-in-factory-'))
  onTestFinished(() => {
    rmSync(sandbox, { recursive: true, force: true })
  })
  const { telemetryDatabasePath, issuesFilePath } = await seedSandboxIn(sandbox)
  const printed: string[] = []
  const telemetry = new MastraSqliteTelemetryStorageClient(
    new MastraSqliteClient(telemetryDatabasePath),
    () => true,
    () => new Date().toISOString(),
  )
  return {
    printed,
    run: (...argv) =>
      runStandInFactory([...argv, '--no-input'], {
        databasePath: telemetryDatabasePath,
        issuesFilePath,
        stepMilliseconds: 0,
        print: (line) => printed.push(line),
      }),
    runOf: async (issueNumber) =>
      (await telemetry.listRunSummaries()).find((run) => run.issueNumber === issueNumber),
  }
}

describe('runStandInFactory', () => {
  it('waits with a plan after it started on an issue', async () => {
    const factory = await standInFactory()

    const exitCode = await factory.run('start-implementation', '511', ...SETTINGS)

    expect(exitCode).toBe(3)
    expect(factory.printed[0]).toBe('The run issue-511 has started.')
    expect(await factory.runOf(511)).toMatchObject({
      status: 'suspended',
      waitsFor: { kind: 'plan', replies: ['approve', 'change'], number: 511, runId: 'issue-511' },
      settings: { model: 'demo/model', observerModel: 'demo/observer', thinking: 'low' },
    })
  })

  it('opens a pull request that every reviewer approves once its plan is approved', async () => {
    const factory = await standInFactory()
    await factory.run('start-implementation', '511', ...SETTINGS)

    const exitCode = await factory.run('resume', '511', '--approve')

    const run = await factory.runOf(511)
    expect(exitCode).toBe(0)
    expect(run).toMatchObject({ status: 'completed', boardColumn: 'human-review' })
    expect(run?.prNumber).toBeGreaterThan(552)
    expect(run?.verdicts.map((verdict) => verdict.status)).toStrictEqual(
      Array.from({ length: 5 }, () => 'passed'),
    )
  })

  it('writes a new plan when changes are requested', async () => {
    const factory = await standInFactory()
    await factory.run('start-implementation', '511', ...SETTINGS)

    await factory.run('resume', '511', '--changes=Use SHA-256.')

    expect((await factory.runOf(511))?.waitsFor?.text).toContain('Use SHA-256.')
  })

  it('accepts a reply to the plan that the person saw', async () => {
    const factory = await standInFactory()
    await factory.run('start-implementation', '511', ...SETTINGS)
    const version = (await factory.runOf(511))?.waitsFor?.version

    expect(
      await factory.run(
        'resume',
        '511',
        '--approve',
        '--seen-run=issue-511',
        `--seen-version=${String(version)}`,
      ),
    ).toBe(0)
  })

  it.each([
    {
      seen: '--seen-run=issue-511-0',
      refusal: 'The newest run for 511 is issue-511 now. Look at it before you reply.',
    },
    {
      seen: '--seen-version=older',
      refusal: 'The run issue-511 waits for something else now. Look at it before you reply.',
    },
  ])('refuses a reply that was written after $seen', async ({ seen, refusal }) => {
    const factory = await standInFactory()
    await factory.run('start-implementation', '511', ...SETTINGS)

    await expect(factory.run('resume', '511', '--approve', seen)).rejects.toThrow(
      new StandInFactoryError(refusal),
    )
  })

  it('builds straight through without approvals', async () => {
    const factory = await standInFactory()

    await factory.run('start-implementation', '511', ...SETTINGS, '--no-approvals')

    expect((await factory.runOf(511))?.status).toBe('completed')
  })

  it('waits with its responses to the comments on a pull request', async () => {
    const factory = await standInFactory()
    await factory.run('start-implementation', '511', ...SETTINGS, '--no-approvals')
    const pullRequest = String((await factory.runOf(511))?.prNumber)

    await factory.run('address-feedback', pullRequest, ...SETTINGS)

    expect((await factory.runOf(511))?.waitsFor).toMatchObject({
      kind: 'responses',
      number: Number(pullRequest),
    })
  })

  it('finishes once its responses are approved', async () => {
    const factory = await standInFactory()
    await factory.run('start-implementation', '511', ...SETTINGS, '--no-approvals')
    const pullRequest = String((await factory.runOf(511))?.prNumber)
    await factory.run('address-feedback', pullRequest, ...SETTINGS)

    expect(await factory.run('resume', pullRequest, '--approve')).toBe(0)
  })

  it('refuses a reply to a ticket that waits for nothing', async () => {
    const factory = await standInFactory()

    await expect(factory.run('resume', '511', '--approve')).rejects.toThrow(
      new StandInFactoryError('Nothing waits for you on 511.'),
    )
    expect(factory.printed).toStrictEqual([])
  })

  it('refuses to start on an issue that another command works on', async () => {
    const factory = await standInFactory()

    await expect(factory.run('start-implementation', '409', ...SETTINGS)).rejects.toThrow(
      'Another factory command already works on 409.',
    )
  })
})
