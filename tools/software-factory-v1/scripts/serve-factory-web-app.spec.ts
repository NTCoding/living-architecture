import { createServer, type Server } from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { factoryFullPlanOf } from './factory-full-plan'
import { UnansweredWebApp, waitUntilWebAppAnswers, webAppCommandOf } from './serve-factory'

const requireFromHere = createRequire(import.meta.url)
const FACTORY_DIRECTORY = path.resolve(process.cwd(), 'tools/software-factory-v1')
const WEB_APP_DIRECTORY = path.join(FACTORY_DIRECTORY, 'apps/web')
const VITE_ENTRYPOINT = path.join(
  path.dirname(requireFromHere.resolve('vite/package.json')),
  'bin',
  'vite.js',
)
const SCRIPTED_SANDBOX_JSON_RUN: readonly string[] = [
  '--agent=pi',
  '--data=sandbox',
  '--issues=json',
]

class MissingServerAddress extends Error {
  constructor(reported: string) {
    super(`Expected the throwaway server to listen on a port. Got ${reported}.`)
    this.name = 'MissingServerAddress'
  }
}

function planOf(argv: readonly string[]) {
  return factoryFullPlanOf({ argv })
}

function listeningAddressOf(server: Server): string {
  const address = server.address()
  if (address === null || typeof address === 'string') {
    throw new MissingServerAddress(String(address))
  }
  return `http://${address.address}:${String(address.port)}/`
}

function startedServer(): Promise<{ readonly server: Server; readonly address: string }> {
  const server = createServer((_request, response) => {
    response.writeHead(200)
    response.end('factory')
  })
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, address: listeningAddressOf(server) })
    })
  })
}

function closed(server: Server): Promise<void> {
  return new Promise<void>((resolve) => {
    server.close(() => {
      resolve()
    })
  })
}

async function addressThatNeverAnswers(): Promise<string> {
  const started = await startedServer()
  await closed(started.server)
  return started.address
}

describe('webAppCommandOf', () => {
  it('returns the Vite command with the address of the BFF of this run', () => {
    const plan = planOf([...SCRIPTED_SANDBOX_JSON_RUN, '--port', '4952'])
    expect(webAppCommandOf(plan)).toStrictEqual({
      entrypoint: VITE_ENTRYPOINT,
      args: ['--port', '5179', '--strictPort', '--host', '127.0.0.1'],
      environment: {
        VITE_FACTORY_MODE: 'bff',
        FACTORY_BFF_ORIGIN: 'http://127.0.0.1:4952',
      },
      workingDirectory: WEB_APP_DIRECTORY,
      startsChildProcesses: true,
    })
  })

  it('passes the port in --web-port to Vite', () => {
    const plan = planOf([...SCRIPTED_SANDBOX_JSON_RUN, '--port', '4952', '--web-port', '5181'])
    expect(webAppCommandOf(plan)?.args).toStrictEqual([
      '--port',
      '5181',
      '--strictPort',
      '--host',
      '127.0.0.1',
    ])
  })

  it('returns undefined for a run with --release', () => {
    expect(webAppCommandOf(planOf([...SCRIPTED_SANDBOX_JSON_RUN, '--release']))).toBeUndefined()
  })
})

describe('waitUntilWebAppAnswers', () => {
  it('returns once the address answers', async () => {
    const started = await startedServer()
    await expect(waitUntilWebAppAnswers(started.address, 5)).resolves.toBeUndefined()
    await closed(started.server)
  })

  it('throws UnansweredWebApp when the address never answers', async () => {
    const address = await addressThatNeverAnswers()

    await expect(waitUntilWebAppAnswers(address, 2)).rejects.toThrow(UnansweredWebApp)
  })

  it('states the address that never answered with the number of tries', async () => {
    const address = await addressThatNeverAnswers()

    await expect(waitUntilWebAppAnswers(address, 2)).rejects.toThrow(
      `The web app did not answer at ${address} after 2 tries.`,
    )
  })
})
