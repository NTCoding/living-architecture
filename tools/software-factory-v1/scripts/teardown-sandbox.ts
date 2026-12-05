import { execFileSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import path from 'node:path'

const FACTORY_ROOT = path.resolve(process.cwd(), 'tools/software-factory-v1')
const REPOSITORY_ROOT = path.resolve(FACTORY_ROOT, '../..')
const SANDBOX_DIRECTORY = path.join(FACTORY_ROOT, '.test-sandbox')

export function teardownSandbox(): readonly string[] {
  rmSync(SANDBOX_DIRECTORY, { recursive: true, force: true })
  const status = execFileSync('/usr/bin/git', ['status', '--porcelain'], {
    cwd: REPOSITORY_ROOT,
    encoding: 'utf8',
  })
  return status
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && line.includes('.test-sandbox'))
}

const leaked = teardownSandbox()
if (leaked.length > 0) {
  process.stderr.write(`The sandbox left test files behind:\n${leaked.join('\n')}\n`)
  process.exitCode = 1
} else {
  process.stdout.write('Removed the factory sandbox and found no leaked test files.\n')
}
