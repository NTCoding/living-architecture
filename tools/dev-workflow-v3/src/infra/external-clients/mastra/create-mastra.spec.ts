import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { Mastra } from '@mastra/core'
import { createHonoServer } from '@mastra/deployer/server'
import { createScorer } from '@mastra/core/evals'
import { Observability } from '@mastra/observability'
import {
  createMastraInstance,
  createMastraStorage,
  createObservability,
  observationalMemoryModelOf,
  MissingObservationalMemoryModel,
} from './create-mastra'

describe('createMastraStorage', () => {
  it('creates LibSQL storage and memory over one database', () => {
    const directory = mkdtempSync(join(tmpdir(), 'factory-storage-'))

    const { storage, memory } = createMastraStorage(`file:${directory}/mastra.db`)

    expect(storage.id).toBe('factory')
    expect(memory).toBeDefined()
  })

  it('refuses the observational memory model before the run sets one', () => {
    expect(() => observationalMemoryModelOf()).toThrow(MissingObservationalMemoryModel)
  })

  it('resolves the observational memory model the run set from the command line', () => {
    const directory = mkdtempSync(join(tmpdir(), 'factory-storage-'))
    const { setObservationalMemoryModel, memory } = createMastraStorage(
      `file:${directory}/mastra.db`,
    )

    setObservationalMemoryModel('zai/glm-5.3-flash')

    expect(memory).toBeDefined()
    expect(observationalMemoryModelOf()).toStrictEqual({
      providerId: 'zai',
      modelId: 'glm-5.3-flash',
    })
  })
})

describe('createObservability', () => {
  it('creates observability for the dev-workflow-v3 service', () => {
    const directory = mkdtempSync(join(tmpdir(), 'factory-observability-'))
    const observability = createObservability(join(directory, 'mastra-logs.jsonl'))

    expect(observability).toBeInstanceOf(Observability)
  })
})

describe('createMastraInstance', () => {
  it('creates the Mastra instance over the shared storage', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'factory-mastra-'))
    const { storage } = createMastraStorage(`file:${directory}/mastra.db`)

    const mastra = createMastraInstance({
      storage,
      logFilePath: join(directory, 'mastra-logs.jsonl'),
      agents: {},
      workflows: {},
      scorers: {
        effort: {
          scorer: createScorer({ id: 'effort', description: 'spec scorer' }),
        },
      },
    })

    expect(mastra).toBeInstanceOf(Mastra)
    expect(mastra.getStorage()).toBeDefined()
  })

  it('logs to the log file instead of the terminal', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'factory-mastra-'))
    const logFilePath = join(directory, 'mastra-logs.jsonl')
    const terminal = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const mastra = createMastraInstance({
      storage: createMastraStorage(`file:${directory}/mastra.db`).storage,
      logFilePath,
      agents: {},
      workflows: {},
      scorers: {},
    })

    mastra.getLogger().error('The step failed.')

    await vi.waitFor(() => {
      expect(readFileSync(logFilePath, 'utf8')).toContain('The step failed.')
    })
    expect(terminal).not.toHaveBeenCalled()
  })
})

describe('the server of the Mastra instance', () => {
  function emptyMastra() {
    const directory = mkdtempSync(join(tmpdir(), 'factory-mastra-'))
    return createMastraInstance({
      storage: createMastraStorage(`file:${directory}/mastra.db`).storage,
      logFilePath: join(directory, 'mastra-logs.jsonl'),
      agents: {},
      workflows: {},
      scorers: {},
    })
  }

  async function answerTo(address: string, headers: Readonly<Record<string, string>>) {
    const server = await createHonoServer(emptyMastra())
    return await server.request(`${address}/api/agents`, { headers })
  }

  it.each([
    ['opens an address', 'http://localhost:4111', {}],
    ['is its own', 'http://127.0.0.1:4111', { origin: 'http://127.0.0.1:4111' }],
  ])('answers a page that %s', async (_which, address, headers) => {
    expect((await answerTo(address, headers)).status).toBe(200)
  })

  it.each([
    ['another website', 'http://127.0.0.1:4111', { origin: 'https://example.com' }],
    [
      'another program on this computer',
      'http://localhost:4111',
      { origin: 'http://localhost:3000' },
    ],
    ['a page without an address', 'http://localhost:4111', { origin: 'null' }],
    ['a website that points its name at this computer', 'http://example.com:4111', {}],
  ])('refuses %s', async (_who, address, headers) => {
    expect((await answerTo(address, headers)).status).toBe(403)
  })

  it('does not let another website read an answer', async () => {
    const answer = await answerTo('http://localhost:4111', {})

    expect(answer.headers.get('access-control-allow-origin')).toBeNull()
  })

  it('listens on this computer only', () => {
    expect(emptyMastra().getServer()?.host).toBe('127.0.0.1')
  })
})
