import { existsSync } from 'node:fs'
import { spawn } from 'node:child_process'
import path from 'node:path'
import { SANDBOX_ARTIFACTS_DIRECTORY, SANDBOX_DATABASE_PATH, seedSandbox } from './seed-sandbox'

const FACTORY_ROOT = path.resolve(process.cwd(), 'tools/software-factory-v1')
const BFF_ENTRYPOINT = path.join(FACTORY_ROOT, 'apps', 'bff', 'src', 'shell', 'main.ts')
const PORT = '4848'

if (!existsSync(SANDBOX_ARTIFACTS_DIRECTORY)) {
  seedSandbox()
}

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
    '--port',
    PORT,
  ],
  {
    cwd: path.resolve(FACTORY_ROOT, '../..'),
    env: { ...process.env, NODE_OPTIONS: '--conditions=@living-architecture/source' },
    stdio: 'inherit',
  },
)

server.on('exit', (code) => {
  process.exitCode = code ?? 1
})
