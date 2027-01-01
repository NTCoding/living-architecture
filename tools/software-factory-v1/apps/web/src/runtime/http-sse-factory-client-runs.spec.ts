import type { RunRequest } from '@software-factory/execution-telemetry-published-language'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FactoryHttpError, HttpSseFactoryClient } from './http-sse-factory-client'
import { jsonResponse, stubFetch } from './__fixtures__/factory-client-fixtures'

const REQUEST: RunRequest = {
  work: 'build-issue',
  number: 511,
  settings: { model: 'demo/model', observerModel: 'demo/observer', thinking: 'medium' },
  approvals: true,
}

const REFUSAL = 'Another factory command already works on 511.'

afterEach(() => {
  vi.unstubAllGlobals()
})

const REPLY = {
  seen: { number: 511, runId: 'issue-511', version: '07b24d77' },
  reply: { kind: 'approve' },
} as const

describe('HttpSseFactoryClient runs', () => {
  it('starts a run', async () => {
    const calls = stubFetch(() => jsonResponse({ notice: 'Assign the issue yourself.' }))

    const started = await new HttpSseFactoryClient().startRun(REQUEST)

    expect(calls[0]?.url).toBe('/api/runs')
    expect(calls[0]?.init?.body).toBe(JSON.stringify(REQUEST))
    expect(started).toStrictEqual({ notice: 'Assign the issue yourself.' })
  })

  it('sends a reply to a run', async () => {
    const calls = stubFetch(() => jsonResponse({}))

    await new HttpSseFactoryClient().replyToRun(REPLY)

    expect(calls[0]?.url).toBe('/api/runs/replies')
    expect(calls[0]?.init?.body).toBe(JSON.stringify(REPLY))
  })

  it.each([
    { command: 'a start', send: (client: HttpSseFactoryClient) => client.startRun(REQUEST) },
    {
      command: 'a reply',
      send: (client: HttpSseFactoryClient) => client.replyToRun(REPLY),
    },
  ])('throws the reason when the factory refuses $command', async ({ send }) => {
    stubFetch(() => jsonResponse({ error: { code: 'conflict', message: REFUSAL } }, 409))

    await expect(send(new HttpSseFactoryClient())).rejects.toThrow(
      new FactoryHttpError(409, 'conflict', REFUSAL),
    )
  })
})
