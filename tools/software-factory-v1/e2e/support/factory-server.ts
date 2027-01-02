import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { createInterface } from 'node:readline'
import type { Readable } from 'node:stream'

const FACTORY_ROOT = path.resolve(process.cwd(), 'tools/software-factory-v1')
const SCREENSHOT_DIRECTORY = path.join(FACTORY_ROOT, 'e2e', 'screenshots')
const TSX_CLI = path.join(
  path.dirname(createRequire(import.meta.url).resolve('tsx/package.json')),
  'dist',
  'cli.mjs',
)

export class FactoryE2eError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FactoryE2eError'
  }
}

export interface FactorySandboxOptions {
  /** The PRD of this epic gets 25 comments. */
  readonly epicWithManyComments?: string
}

export interface FactoryServer {
  readonly url: string
  readonly startStandInAgent: () => { readonly stop: () => void }
  readonly replyThroughFactoryPlan: (threadId: string, epicSlug: string, reply: string) => void
  /** Merges the pull request with the plan of an epic, as the person does on GitHub. */
  readonly mergePlan: (epicSlug: string) => void
  /** Closes every ticket of an epic, as GitHub does once their pull requests are merged. */
  readonly closeTickets: (milestone: string) => void
  readonly stop: () => void
}

export async function startFactoryServer(
  sandboxName: string,
  port: number,
  { epicWithManyComments }: FactorySandboxOptions = {},
): Promise<FactoryServer> {
  const url = `http://127.0.0.1:${String(port)}`
  const sandbox = path.join(FACTORY_ROOT, '.test-sandbox', 'e2e', sandboxName)
  const artifacts = path.join(sandbox, 'artifacts', 'planning', 'PRDs')
  const issues = path.join(sandbox, '.factory', 'issues.json')
  const environment = {
    ...process.env,
    FACTORY_ARTIFACTS_DIR: artifacts,
    STAND_IN_FACTORY_DATABASE: path.join(sandbox, '.factory', 'mastra.db'),
    STAND_IN_FACTORY_ISSUES: issues,
    NODE_OPTIONS: '--conditions=@living-architecture/source',
  }
  execFileSync(
    process.execPath,
    [TSX_CLI, path.join(FACTORY_ROOT, 'scripts/seed-sandbox.ts'), '--sandbox', sandbox],
    { env: environment, stdio: 'ignore' },
  )
  if (epicWithManyComments !== undefined) {
    execFileSync(
      process.execPath,
      [
        TSX_CLI,
        path.join(FACTORY_ROOT, 'e2e/support/fill-the-comment-margin.ts'),
        artifacts,
        epicWithManyComments,
      ],
      { env: environment, stdio: ['ignore', 'ignore', 'inherit'] },
    )
  }
  const server = spawn(
    process.execPath,
    [
      TSX_CLI,
      path.join(FACTORY_ROOT, 'apps/bff/src/shell/main.ts'),
      '--artifacts-dir',
      artifacts,
      '--mastra-db',
      path.join(sandbox, '.factory', 'mastra.db'),
      '--issue-tracker',
      'fixture',
      '--issues-file',
      issues,
      '--factory-script',
      path.join(FACTORY_ROOT, 'scripts/stand-in-factory.ts'),
      '--port',
      String(port),
    ],
    { env: environment, stdio: ['ignore', 'pipe', 'ignore'] },
  )
  await waitUntilListening(server.stdout, url)
  const running = [server]
  return {
    url,
    startStandInAgent: () => {
      const agent = spawn(
        process.execPath,
        [
          TSX_CLI,
          path.join(FACTORY_ROOT, 'scripts/mock-agent.ts'),
          '--artifacts-dir',
          artifacts,
          '--issue-tracker',
          'fixture',
          '--issues-file',
          issues,
        ],
        { env: environment, stdio: ['ignore', 'pipe', 'ignore'] },
      )
      agent.stdout.resume()
      running.push(agent)
      return {
        stop: () => {
          agent.kill()
        },
      }
    },
    replyThroughFactoryPlan: (threadId, epicSlug, reply) => {
      execFileSync(
        process.execPath,
        [
          TSX_CLI,
          path.join(FACTORY_ROOT, 'apps/cli/src/shell/main.ts'),
          'threads',
          'reply',
          threadId,
          '--epic',
          epicSlug,
          reply,
        ],
        { env: environment, stdio: ['ignore', 'ignore', 'inherit'] },
      )
    },
    mergePlan: (epicSlug) => {
      execFileSync(
        process.execPath,
        [TSX_CLI, path.join(FACTORY_ROOT, 'scripts/merge-stand-in-plan.ts'), issues, epicSlug],
        { env: environment, stdio: ['ignore', 'ignore', 'inherit'] },
      )
    },
    closeTickets: (milestone) => {
      execFileSync(
        process.execPath,
        [TSX_CLI, path.join(FACTORY_ROOT, 'scripts/close-stand-in-tickets.ts'), issues, milestone],
        { env: environment, stdio: ['ignore', 'ignore', 'inherit'] },
      )
    },
    stop: () => {
      for (const started of running) {
        started.kill()
      }
    },
  }
}

async function waitUntilListening(serverOutput: Readable, url: string): Promise<void> {
  const lines = createInterface({ input: serverOutput, signal: AbortSignal.timeout(30_000) })
  for await (const line of lines) {
    if (line.includes(`listening on ${url}/`)) {
      serverOutput.resume()
      return
    }
  }
  throw new FactoryE2eError(`The factory server never listened on ${url}.`)
}

export function screenshotPath(name: string, viewport: string): string {
  mkdirSync(SCREENSHOT_DIRECTORY, { recursive: true })
  return path.join(SCREENSHOT_DIRECTORY, `${name}-${viewport}.png`)
}
