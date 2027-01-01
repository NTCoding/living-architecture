import type { RunRequest } from '@software-factory/execution-telemetry-published-language'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FactoryHttpError, HttpSseFactoryClient } from './http-sse-factory-client'
import { jsonResponse, stubFetch } from './__fixtures__/factory-client-fixtures'

const REQUEST: RunRequest = {
  work: 'build-issue',
  number: 511,
  settings: { model: 'demo/model', observerModel: 'demo/observer', thinking: 'medium' },
  approvals: { plan: true, fixes: false },
}

const REFUSAL = 'Another factory command already works on 511.'

afterEach(() => {
  vi.unstubAllGlobals()
})

const REPLY = {
  seen: { number: 511, runId: 'issue-511', version: '07b24d77' },
  reply: { kind: 'approve' },
} as const

describe('HttpSseFactoryClient.listModels', () => {
  it('returns the models that the factory has a key for', async () => {
    const calls = stubFetch(() => jsonResponse({ models: ['demo/model'] }))

    await expect(new HttpSseFactoryClient().listModels()).resolves.toStrictEqual(['demo/model'])
    expect(calls[0]?.url).toBe('/api/models')
  })
})

describe('HttpSseFactoryClient.startRun', () => {
  it('returns the notice of a run that started', async () => {
    const calls = stubFetch(() => jsonResponse({ notice: 'Assign the issue yourself.' }))

    const started = await new HttpSseFactoryClient().startRun(REQUEST)

    expect(calls[0]?.url).toBe('/api/runs')
    expect(calls[0]?.init?.body).toBe(JSON.stringify(REQUEST))
    expect(started).toStrictEqual({ notice: 'Assign the issue yourself.' })
  })

  it('throws the reason when the factory refuses the run', async () => {
    stubFetch(() => jsonResponse({ error: { code: 'conflict', message: REFUSAL } }, 409))

    await expect(new HttpSseFactoryClient().startRun(REQUEST)).rejects.toThrow(
      new FactoryHttpError(409, 'conflict', REFUSAL),
    )
  })
})

describe('HttpSseFactoryClient.replyToRun', () => {
  it('sends the reply together with what the person saw', async () => {
    const calls = stubFetch(() => jsonResponse({}))

    await new HttpSseFactoryClient().replyToRun(REPLY)

    expect(calls[0]?.url).toBe('/api/runs/replies')
    expect(calls[0]?.init?.body).toBe(JSON.stringify(REPLY))
  })

  it('throws the reason when the factory refuses the reply', async () => {
    stubFetch(() => jsonResponse({ error: { code: 'conflict', message: REFUSAL } }, 409))

    await expect(new HttpSseFactoryClient().replyToRun(REPLY)).rejects.toThrow(
      new FactoryHttpError(409, 'conflict', REFUSAL),
    )
  })
})
