import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'

const requireFromHere = createRequire(import.meta.url)

const REPOSITORY_ROOT = path.resolve(process.cwd())
const FACTORY_ROOT = path.join(REPOSITORY_ROOT, 'tools', 'software-factory-v1')
const SANDBOX_ARTIFACTS = path.join(FACTORY_ROOT, '.test-sandbox', 'artifacts', 'planning', 'PRDs')
const SANDBOX_DATABASE = path.join(FACTORY_ROOT, '.test-sandbox', '.factory', 'mastra.db')
const SCREENSHOT_DIRECTORY = path.join(FACTORY_ROOT, 'e2e', 'screenshots')

export const FACTORY_URL = 'http://127.0.0.1:4849'

export class FactoryE2eError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FactoryE2eError'
  }
}

function seedSandbox(): void {
  if (existsSync(SANDBOX_ARTIFACTS)) {
    return
  }
  execFileSync(
    process.execPath,
    [tsxCliPath(), path.join(FACTORY_ROOT, 'scripts', 'seed-sandbox.ts')],
    { cwd: REPOSITORY_ROOT, stdio: 'ignore' },
  )
}

function tsxCliPath(): string {
  return path.join(path.dirname(requireFromHere.resolve('tsx/package.json')), 'dist', 'cli.mjs')
}

function nxCliPath(): string {
  return requireFromHere.resolve('nx/bin/nx.js')
}

function buildWebAppInBffMode(): void {
  execFileSync(process.execPath, [nxCliPath(), 'build', '@software-factory/web'], {
    cwd: REPOSITORY_ROOT,
    env: { ...process.env, VITE_FACTORY_MODE: 'bff' },
    stdio: 'ignore',
  })
}

export async function startFactoryServer(): Promise<ChildProcess> {
  seedSandbox()
  buildWebAppInBffMode()
  mkdirSync(SCREENSHOT_DIRECTORY, { recursive: true })
  const server = spawn(
    process.execPath,
    [
      tsxCliPath(),
      path.join(FACTORY_ROOT, 'apps/bff/src/shell/main.ts'),
      '--artifacts-dir',
      SANDBOX_ARTIFACTS,
      '--mastra-db',
      SANDBOX_DATABASE,
      '--issue-tracker',
      'fixture',
      '--port',
      '4849',
    ],
    {
      cwd: REPOSITORY_ROOT,
      env: { ...process.env, NODE_OPTIONS: '--conditions=@living-architecture/source' },
      stdio: 'ignore',
    },
  )
  await waitForServer()
  return server
}

async function waitForServer(attempt = 0): Promise<void> {
  if (await isServerReady()) {
    return
  }
  if (attempt >= 60) {
    throw new FactoryE2eError(`The factory server did not answer on ${FACTORY_URL}.`)
  }
  await new Promise((resolve) => {
    setTimeout(resolve, 250)
  })
  await waitForServer(attempt + 1)
}

async function isServerReady(): Promise<boolean> {
  try {
    const response = await fetch(`${FACTORY_URL}/api/boards/all-epics`)
    return response.ok
  } catch {
    return false
  }
}

export function screenshotPath(name: string, viewport: string): string {
  return path.join(SCREENSHOT_DIRECTORY, `${name}-${viewport}.png`)
}
