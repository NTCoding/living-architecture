import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import {
  openFactoryFixture,
  parseJsonBody,
  type FactoryFixture,
} from './__fixtures__/factory-fixture'

const BUILD_COMMAND = path.join(import.meta.dirname, '__fixtures__', 'recording-build-command.mts')

const errorSchema = z.object({ error: z.object({ message: z.string() }) })
const startedSchema = z.object({ notice: z.string().optional() })
const issuesFileSchema = z.object({
  issues: z.array(
    z.object({ number: z.number(), assignees: z.array(z.object({ login: z.string() })) }),
  ),
})

const REQUEST = {
  work: 'build-issue',
  number: 503,
  settings: { model: 'demo/model', observerModel: 'demo/observer', thinking: 'medium' },
  approvals: { plan: true, fixes: true },
}

const SEEN = { number: 503, runId: 'issue-503', version: '07b24d77' }

interface FactoryWithRecording extends FactoryFixture {
  readonly recordedCommands: () => unknown
}

async function factoryThatBuilds(): Promise<FactoryWithRecording> {
  const factory = await openFactoryFixture(false, BUILD_COMMAND)
  const recording = path.join(factory.directory, 'commands.jsonl')
  vi.stubEnv('RECORDED_BUILD_COMMANDS', recording)
  return {
    ...factory,
    recordedCommands: () =>
      readFileSync(recording, 'utf8')
        .trim()
        .split('\n')
        .map((line) => z.array(z.string()).parse(JSON.parse(line))),
  }
}

function post(factory: FactoryFixture, address: string, body: unknown): Promise<Response> {
  return Promise.resolve(
    factory.running.app.request(address, { method: 'POST', body: JSON.stringify(body) }),
  )
}

describe('POST /api/runs', () => {
  it.each([
    { work: 'build-issue', skipped: [], command: 'start-implementation', options: [] },
    {
      work: 'build-issue',
      skipped: ['plan', 'fixes'],
      command: 'start-implementation',
      options: ['--no-plan-approval', '--no-fix-approval'],
    },
    {
      work: 'build-issue',
      skipped: ['plan'],
      command: 'start-implementation',
      options: ['--no-plan-approval'],
    },
    {
      work: 'review-pull-request',
      skipped: ['plan', 'fixes'],
      command: 'review-pull-request',
      options: [],
    },
    {
      work: 'address-feedback',
      skipped: ['plan', 'fixes'],
      command: 'address-feedback',
      options: ['--no-fix-approval'],
    },
  ])(
    'runs $command with $options for $work without the approvals $skipped',
    async ({ work, skipped, command, options }) => {
      const factory = await factoryThatBuilds()
      const approvals = { plan: !skipped.includes('plan'), fixes: !skipped.includes('fixes') }

      const response = await post(factory, '/api/runs', { ...REQUEST, work, approvals })

      expect(response.status).toBe(200)
      expect(factory.recordedCommands()).toStrictEqual([
        [
          command,
          '503',
          '--model=demo/model',
          '--observer-model=demo/observer',
          '--thinking=medium',
          ...options,
          '--no-input',
        ],
      ])
    },
  )

  it('assigns the issue to the person once the run started', async () => {
    const factory = await factoryThatBuilds()

    await post(factory, '/api/runs', REQUEST)

    const { issues } = issuesFileSchema.parse(
      JSON.parse(readFileSync(factory.issuesFilePath, 'utf8')),
    )
    expect(issues.find((issue) => issue.number === 503)?.assignees).toStrictEqual([
      { login: 'you' },
    ])
  })

  it('gives a notice when the run started but GitHub refuses to assign the issue', async () => {
    const factory = await factoryThatBuilds()
    writeFileSync(factory.issuesFilePath, 'no JSON')

    const response = await post(factory, '/api/runs', REQUEST)

    expect(response.status).toBe(200)
    expect((await parseJsonBody(startedSchema, response)).notice).toContain(
      "The run started, but issue #503 isn't assigned to you on GitHub.",
    )
  })

  it('answers with the reason when the command refuses', async () => {
    const factory = await factoryThatBuilds()

    const response = await post(factory, '/api/runs', { ...REQUEST, number: 404 })

    expect(response.status).toBe(409)
    expect((await parseJsonBody(errorSchema, response)).error.message).toBe(
      'Another factory command already works on 404.',
    )
  })

  it('refuses when the factory has no command that builds', async () => {
    const factory = await openFactoryFixture()

    const response = await post(factory, '/api/runs', REQUEST)

    expect(response.status).toBe(409)
    expect((await parseJsonBody(errorSchema, response)).error.message).toBe(
      'This factory was started without a command that builds tickets.',
    )
  })

  it.each([
    { reason: 'the model has no provider', settings: { ...REQUEST.settings, model: 'model' } },
    { reason: 'the thinking level is unknown', settings: { ...REQUEST.settings, thinking: 'x' } },
  ])('refuses a request when $reason', async ({ settings }) => {
    const factory = await openFactoryFixture()

    expect((await post(factory, '/api/runs', { ...REQUEST, settings })).status).toBe(400)
  })

  it('refuses in read only mode', async () => {
    const factory = await openFactoryFixture(true, BUILD_COMMAND)

    expect((await post(factory, '/api/runs', REQUEST)).status).toBe(409)
  })
})

describe('POST /api/runs/replies', () => {
  it('passes on no version for a run whose process stopped', async () => {
    const factory = await factoryThatBuilds()
    const seen = { number: 503, runId: 'issue-503' }

    await post(factory, '/api/runs/replies', { seen, reply: { kind: 'continue' } })

    expect(factory.recordedCommands()).toStrictEqual([
      ['resume', '503', '--seen-run=issue-503', '--no-input'],
    ])
  })

  it.each([
    { reply: { kind: 'approve' }, args: ['--approve'] },
    {
      reply: { kind: 'answer', text: '- Yes.\nBoth.', conversation: 2 },
      args: ['--answer=- Yes.\nBoth.', '--conversation=2'],
    },
    { reply: { kind: 'skip' }, args: ['--skip'] },
    { reply: { kind: 'continue' }, args: [] },
  ])('passes on the reply $reply.kind', async ({ reply, args }) => {
    const factory = await factoryThatBuilds()

    const response = await post(factory, '/api/runs/replies', { seen: SEEN, reply })

    expect(response.status).toBe(200)
    expect(factory.recordedCommands()).toStrictEqual([
      ['resume', '503', ...args, '--seen-run=issue-503', '--seen-version=07b24d77', '--no-input'],
    ])
  })

  it('answers with the reason when the command refuses', async () => {
    const factory = await factoryThatBuilds()
    const reply = { kind: 'approve' }

    const response = await post(factory, '/api/runs/replies', {
      seen: { ...SEEN, number: 404 },
      reply,
    })

    expect(response.status).toBe(409)
  })

  it.each([
    { kind: 'answer', text: ' ', conversation: 1 },
    { kind: 'answer', text: 'Yes.' },
  ])('refuses the incomplete answer %j', async (reply) => {
    const factory = await openFactoryFixture()

    expect((await post(factory, '/api/runs/replies', { seen: SEEN, reply })).status).toBe(400)
  })

  it('refuses in read only mode', async () => {
    const factory = await openFactoryFixture(true, BUILD_COMMAND)
    const reply = { kind: 'approve' }

    expect((await post(factory, '/api/runs/replies', { seen: SEEN, reply })).status).toBe(409)
  })
})

describe('GET /api/models', () => {
  it('lists the models of the factory and asks the command only once', async () => {
    const factory = await factoryThatBuilds()

    await factory.running.app.request('/api/models')
    const response = await factory.running.app.request('/api/models')

    expect(await response.json()).toStrictEqual({ models: ['demo/model', 'demo/observer'] })
    expect(factory.recordedCommands()).toStrictEqual([['models']])
  })

  it('answers with the reason when the factory has no command that builds', async () => {
    const factory = await openFactoryFixture()

    const response = await factory.running.app.request('/api/models')

    expect(response.status).toBe(409)
    expect((await parseJsonBody(errorSchema, response)).error.message).toBe(
      'This factory was started without a command that builds tickets.',
    )
  })
})
