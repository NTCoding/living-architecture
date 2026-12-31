import { execFileSync, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import {
  SANDBOX_ARTIFACTS_DIRECTORY,
  SANDBOX_DATABASE_PATH,
  SANDBOX_ISSUES_PATH,
  seedSandbox,
} from './seed-sandbox'

const requireFromHere = createRequire(import.meta.url)
const FACTORY_ROOT = path.resolve(process.cwd(), 'tools/software-factory-v1')
const BFF_ENTRYPOINT = path.join(FACTORY_ROOT, 'apps', 'bff', 'src', 'shell', 'main.ts')
const PORT = '4848'
const USE_MOCK_AGENT =
  !process.argv.includes('--no-mock-agent') && process.env['FACTORY_NO_MOCK_AGENT'] !== '1'

function nxCliPath(): string {
  return requireFromHere.resolve('nx/bin/nx.js')
}

function buildWebAppInBffMode(): void {
  execFileSync(process.execPath, [nxCliPath(), 'build', '@software-factory/web'], {
    cwd: path.resolve(FACTORY_ROOT, '../..'),
    env: { ...process.env, VITE_FACTORY_MODE: 'bff' },
    stdio: 'inherit',
  })
}

async function serveSandbox(): Promise<void> {
  if (!existsSync(SANDBOX_ARTIFACTS_DIRECTORY)) {
    await seedSandbox()
  }

  buildWebAppInBffMode()

  const server = spawn(
    process.execPath,
    [
      path.resolve(FACTORY_ROOT, '../../node_modules/tsx/dist/cli.mjs'),
      BFF_ENTRYPOINT,
      '--artifacts-dir',
      SANDBOX_ARTIFACTS_DIRECTORY,
      '--mastra-db',
      SANDBOX_DATABASE_PATH,
      '--issue-tracker',
      'fixture',
      '--issues-file',
      SANDBOX_ISSUES_PATH,
      '--factory-script',
      path.join(FACTORY_ROOT, 'scripts', 'stand-in-factory.ts'),
      '--port',
      PORT,
    ],
    {
      cwd: path.resolve(FACTORY_ROOT, '../..'),
      env: {
        ...process.env,
        NODE_OPTIONS: '--conditions=@living-architecture/source',
        STAND_IN_FACTORY_DATABASE: SANDBOX_DATABASE_PATH,
        STAND_IN_FACTORY_ISSUES: SANDBOX_ISSUES_PATH,
      },
      stdio: 'inherit',
    },
  )

  const mockAgent = USE_MOCK_AGENT
    ? spawn(
        process.execPath,
        [
          path.resolve(FACTORY_ROOT, '../../node_modules/tsx/dist/cli.mjs'),
          path.join(FACTORY_ROOT, 'scripts', 'mock-agent.ts'),
          '--artifacts-dir',
          SANDBOX_ARTIFACTS_DIRECTORY,
          '--issue-tracker',
          'fixture',
          '--issues-file',
          SANDBOX_ISSUES_PATH,
        ],
        {
          cwd: path.resolve(FACTORY_ROOT, '../..'),
          env: { ...process.env, NODE_OPTIONS: '--conditions=@living-architecture/source' },
          stdio: 'inherit',
        },
      )
    : undefined

  server.on('exit', (code) => {
    mockAgent?.kill()
    process.exitCode = code ?? 1
  })

  mockAgent?.on('exit', (code) => {
    console.error(`The mock agent stopped with code ${String(code ?? 1)}.`)
  })
}

void serveSandbox()
