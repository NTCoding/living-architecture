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

const WITHOUT_APPROVALS = [...SETTINGS, '--no-plan-approval', '--no-fix-approval']

function labelsOf(run: ExecutionRunSummary | undefined): readonly string[] | undefined {
  return run?.steps.map((step) => step.label)
}

describe('runStandInFactory', () => {
  it('waits with a plan after it started on an issue', async () => {
    const factory = await standInFactory()

    const exitCode = await factory.run('start-implementation', '511', ...SETTINGS)

    const run = await factory.runOf(511)
    expect(exitCode).toBe(3)
    expect(factory.printed[0]).toBe('The run issue-511 has started.')
    expect(run).toMatchObject({
      status: 'suspended',
      waitsFor: { kind: 'plan', replies: ['approve', 'answer'], number: 511, runId: 'issue-511' },
      settings: { model: 'demo/model', observerModel: 'demo/observer', thinking: 'low' },
    })
    expect(run?.conversations).toMatchObject([
      { title: 'The plan is ready', raisedBy: 'planner', resolved: false, number: 1 },
    ])
  })

  it('waits with the findings of the first review once its plan is approved', async () => {
    const factory = await standInFactory()
    await factory.run('start-implementation', '511', ...SETTINGS)

    const exitCode = await factory.run('resume', '511', '--approve')

    const run = await factory.runOf(511)
    expect(exitCode).toBe(3)
    expect(run?.prNumber).toBeGreaterThan(516)
    expect(run?.waitsFor?.kind).toBe('responses')
    expect(run?.conversations.map(({ title, resolved }) => ({ title, resolved }))).toStrictEqual([
      { title: 'The review has 2 findings', resolved: false },
      { title: 'The plan is ready', resolved: true },
    ])
  })

  it('fixes the findings once they are approved and has the pull request reviewed again', async () => {
    const factory = await standInFactory()
    await factory.run('start-implementation', '511', ...SETTINGS)
    await factory.run('resume', '511', '--approve')

    const exitCode = await factory.run('resume', '511', '--approve')

    const run = await factory.runOf(511)
    expect(exitCode).toBe(0)
    expect(run).toMatchObject({ status: 'completed', boardColumn: 'human-review' })
    expect(labelsOf(run)).toStrictEqual([
      'Setup',
      'Plan',
      'Implement',
      'AI review 1',
      'Fix',
      'AI review 2',
      'Your review',
    ])
    expect(run?.conversations.map(({ title, resolved }) => ({ title, resolved }))).toStrictEqual([
      { title: 'The review has 2 findings', resolved: true },
      { title: 'The plan is ready', resolved: true },
    ])
  })

  it('changes the plan when the person asks for that and waits again', async () => {
    const factory = await standInFactory()
    await factory.run('start-implementation', '511', ...SETTINGS)

    await factory.run('resume', '511', '--answer=Use SHA-256.', '--conversation=1')

    const run = await factory.runOf(511)
    expect(run?.status).toBe('suspended')
    expect(run?.conversations[0]?.messages).toMatchObject([
      { from: 'person', text: 'Use SHA-256.' },
      { from: 'agent', text: 'I changed it. This is new: Use SHA-256.' },
    ])
  })

  it('answers a question of the person and keeps the conversation open', async () => {
    const factory = await standInFactory()

    await factory.run('resume', '411', '--answer=How long does that take?', '--conversation=2')

    const run = await factory.runOf(411)
    expect(run?.status).toBe('suspended')
    expect(run?.conversations[1]).toMatchObject({ resolved: false, number: 2 })
    expect(run?.conversations[1]?.messages.at(-1)?.from).toBe('agent')
  })

  it('carries on once every conversation is resolved', async () => {
    const factory = await standInFactory()

    await factory.run('resume', '411', '--answer=Yes.', '--conversation=1')
    const afterFirstAnswer = await factory.runOf(411)
    await factory.run('resume', '411', '--answer=No.', '--conversation=2')

    expect(afterFirstAnswer?.status).toBe('suspended')
    expect(labelsOf(await factory.runOf(411))).toContain('AI review 1')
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
    ).toBe(3)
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

  it.each([
    { reply: ['--approve'], refusal: 'The run waits for an answer to a question.' },
    {
      reply: ['--answer=Yes.', '--conversation=3'],
      refusal: 'There is no open conversation 3.',
    },
  ])('refuses $reply while an agent waits for an answer', async ({ reply, refusal }) => {
    const factory = await standInFactory()

    await expect(factory.run('resume', '411', ...reply)).rejects.toThrow(
      new StandInFactoryError(refusal),
    )
  })

  it('implements a ticket without a stop when nobody wants to approve anything', async () => {
    const factory = await standInFactory()

    await factory.run('start-implementation', '511', ...WITHOUT_APPROVALS)

    expect((await factory.runOf(511))?.status).toBe('completed')
  })

  it('waits with its replies to the comments on a pull request', async () => {
    const factory = await standInFactory()
    await factory.run('start-implementation', '511', ...WITHOUT_APPROVALS)
    const pullRequest = String((await factory.runOf(511))?.prNumber)

    await factory.run('address-feedback', pullRequest, ...SETTINGS)

    expect((await factory.runOf(511))?.waitsFor).toMatchObject({
      kind: 'responses',
      number: Number(pullRequest),
    })
  })

  it('fixes the comments once its replies are approved', async () => {
    const factory = await standInFactory()
    await factory.run('start-implementation', '511', ...WITHOUT_APPROVALS)
    const pullRequest = String((await factory.runOf(511))?.prNumber)
    await factory.run('address-feedback', pullRequest, ...SETTINGS)

    expect(await factory.run('resume', pullRequest, '--approve')).toBe(0)
    expect((await factory.runOf(511))?.steps.at(-2)).toMatchObject({ step: 'fix', fixed: 2 })
  })

  it('adds a review when the person asks for another one', async () => {
    const factory = await standInFactory()
    await factory.run('start-implementation', '511', ...WITHOUT_APPROVALS)
    const pullRequest = String((await factory.runOf(511))?.prNumber)

    expect(await factory.run('review-pull-request', pullRequest, ...SETTINGS)).toBe(0)
    expect(labelsOf(await factory.runOf(511))).toContain('AI review 3')
  })

  it('lists the models that the sandbox can use', async () => {
    const factory = await standInFactory()

    expect(await factory.run('models')).toBe(0)
    expect(factory.printed).toContain('opencode-go/deepseek-v4.1-flash')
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
      new StandInFactoryError('Another factory command already works on 409.'),
    )
  })

  it('refuses a command that it does not know', async () => {
    const factory = await standInFactory()

    await expect(factory.run('status')).rejects.toThrow(
      new StandInFactoryError("error: unknown command 'status'"),
    )
  })
})
