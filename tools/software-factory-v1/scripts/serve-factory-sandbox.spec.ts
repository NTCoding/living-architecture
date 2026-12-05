import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { MissingSandboxDirectoryValue, sandboxPathsIn } from './seed-sandbox'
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

describe('factoryFullPlanOf with --sandbox', () => {
  it('resolves sandbox paths from the given directory', () => {
    expect(planOf(NAMED_SANDBOX_RUN)).toStrictEqual({
      port: 4848,
      webPort: 5179,
      sandboxDirectory: NAMED_SANDBOX_DIRECTORY,
      artifactsDirectory: NAMED_SANDBOX_PATHS.artifactsDirectory,
      agent: 'pi',
      data: 'sandbox',
      issues: 'json',
      webAppDelivery: 'source',
    })
  })

  it('throws MissingSandboxDirectoryValue when --sandbox flag has no value', () => {
    expect(() => planOf([...SCRIPTED_SANDBOX_JSON_RUN, '--sandbox'])).toThrow(
      new MissingSandboxDirectoryValue(),
    )
  })

  it('keeps real PRDs directory on a --live run even when --sandbox is passed', () => {
    expect(planOf(['--live', '--sandbox', NAMED_SANDBOX_DIRECTORY]).data).toBe('real')
  })
})

describe('bffCommandOf with --sandbox', () => {
  it('passes named sandbox artifacts directory plus telemetry database path to BFF args', () => {
    const plan = planOf(NAMED_SANDBOX_RUN)
    expect(bffCommandOf(plan).args).toContain(NAMED_SANDBOX_PATHS.artifactsDirectory)
    expect(bffCommandOf(plan).args).toContain(NAMED_SANDBOX_PATHS.telemetryDatabasePath)
  })
})

describe('piAgentCommandOf with --sandbox', () => {
  it('passes named sandbox issues file path to pi agent args', () => {
    const plan = planOf(NAMED_SANDBOX_RUN)
    expect(piAgentCommandOf(plan).args).toContain(NAMED_SANDBOX_PATHS.issuesFilePath)
  })
})

describe('announcementOf with --sandbox', () => {
  it('reports the named sandbox directory as the seeded data source', () => {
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
  it('seeds the named sandbox directory rather than the default repository sandbox', async () => {
    const seededDirectories: string[] = []
    await runFactoryFull({
      argv: NAMED_SANDBOX_RUN,
      runtime: {
        buildWebApp: () => undefined,
        seedSandbox: (sandboxDirectory) => seededDirectories.push(sandboxDirectory),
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
