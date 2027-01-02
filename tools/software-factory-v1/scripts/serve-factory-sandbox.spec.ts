import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { sandboxPathsIn } from './seed-sandbox'
import { factoryFullPlanOf } from './factory-full-plan'
import { announcementOf, bffCommandOf, runFactoryFull, piAgentCommandOf } from './serve-factory'

const NAMED_SANDBOX_DIRECTORY = path.join(tmpdir(), 'sf-sandbox-option')
const NAMED_SANDBOX_PATHS = {
  artifactsDirectory: path.join(NAMED_SANDBOX_DIRECTORY, 'artifacts/planning/PRDs'),
  telemetryDatabasePath: path.join(NAMED_SANDBOX_DIRECTORY, '.factory/mastra.db'),
  issuesFilePath: path.join(NAMED_SANDBOX_DIRECTORY, '.factory/issues.json'),
}
const SCRIPTED_SANDBOX_JSON_RUN: readonly string[] = [
  '--agent=pi',
  '--data=sandbox',
  '--issues=json',
]
const NAMED_SANDBOX_RUN: readonly string[] = [
  ...SCRIPTED_SANDBOX_JSON_RUN,
  '--sandbox',
  NAMED_SANDBOX_DIRECTORY,
]

function planOf(argv: readonly string[]) {
  return factoryFullPlanOf({ argv })
}

describe('bffCommandOf with --sandbox', () => {
  it('passes the PRDs directory and the telemetry database of the named sandbox', () => {
    const plan = planOf(NAMED_SANDBOX_RUN)
    expect(bffCommandOf(plan).args).toContain(NAMED_SANDBOX_PATHS.artifactsDirectory)
    expect(bffCommandOf(plan).args).toContain(NAMED_SANDBOX_PATHS.telemetryDatabasePath)
  })
})

describe('piAgentCommandOf with --sandbox', () => {
  it('passes the issues file of the named sandbox', () => {
    const plan = planOf(NAMED_SANDBOX_RUN)
    expect(piAgentCommandOf(plan).args).toContain(NAMED_SANDBOX_PATHS.issuesFilePath)
  })
})

describe('announcementOf with --sandbox', () => {
  it('states the PRDs directory and the issues file of the named sandbox', () => {
    expect(announcementOf(planOf(NAMED_SANDBOX_RUN), [])).toStrictEqual([
      'The factory is up at http://127.0.0.1:5179/.',
      'Agent: pi, started by this run for testing.',
      `Data: ${sandboxPathsIn(NAMED_SANDBOX_DIRECTORY).artifactsDirectory}, a seeded sandbox`,
      `Issues: JSON in ${NAMED_SANDBOX_PATHS.issuesFilePath}`,
      'No epic yet: create one in the app.',
      'Stop it with Ctrl-C.',
    ])
  })
})

describe('runFactoryFull with --sandbox', () => {
  it('seeds the named sandbox', async () => {
    const seededDirectories: string[] = []
    await runFactoryFull({
      argv: NAMED_SANDBOX_RUN,
      runtime: {
        buildWebApp: () => undefined,
        seedSandbox: async (sandboxDirectory) => seededDirectories.push(sandboxDirectory),
        epicSlugsIn: () => [],
        launch: () => ({ stop: () => undefined, whenStopped: () => undefined }),
        waitUntilWebAppAnswers: () => Promise.resolve(),
        onInterrupt: () => undefined,
        finishWith: () => undefined,
        tell: () => undefined,
      },
    })
    expect(seededDirectories).toStrictEqual([NAMED_SANDBOX_DIRECTORY])
  })
})
