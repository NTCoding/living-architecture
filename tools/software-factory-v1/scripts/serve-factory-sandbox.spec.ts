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

describe('the sandbox a rehearsal names', () => {
  it('seeds and serves the directory it was given', () => {
    expect(planOf(NAMED_SANDBOX_RUN)).toStrictEqual({
      port: 4848,
      sandboxDirectory: NAMED_SANDBOX_DIRECTORY,
      artifactsDirectory: NAMED_SANDBOX_PATHS.artifactsDirectory,
      agent: 'pi',
      data: 'sandbox',
      issues: 'json',
    })
  })

  it('hands the named sandbox to the BFF and the agent it starts', () => {
    const plan = planOf(NAMED_SANDBOX_RUN)
    expect(bffCommandOf(plan).args).toContain(NAMED_SANDBOX_PATHS.artifactsDirectory)
    expect(bffCommandOf(plan).args).toContain(NAMED_SANDBOX_PATHS.telemetryDatabasePath)
    expect(piAgentCommandOf(plan).args).toContain(NAMED_SANDBOX_PATHS.issuesFilePath)
  })

  it('tells the owner which sandbox the run seeded', () => {
    expect(announcementOf(planOf(NAMED_SANDBOX_RUN), [])).toStrictEqual([
      'The factory is up at http://127.0.0.1:4848/.',
      'Agent: pi, started by this run for testing.',
      `Data: ${sandboxPathsIn(NAMED_SANDBOX_DIRECTORY).artifactsDirectory}, a seeded sandbox`,
      `Issues: JSON in ${NAMED_SANDBOX_PATHS.issuesFilePath}`,
      'No epic yet: create one in the app.',
      'Stop it with Ctrl-C.',
    ])
  })

  it('seeds the named sandbox rather than the fixed one', () => {
    const seededDirectories: string[] = []
    runFactoryFull({
      argv: NAMED_SANDBOX_RUN,
      runtime: {
        buildWebApp: () => undefined,
        seedSandbox: (sandboxDirectory) => seededDirectories.push(sandboxDirectory),
        epicSlugsIn: () => [],
        launch: () => ({ stop: () => undefined, whenStopped: () => undefined }),
        onInterrupt: () => undefined,
        finishWith: () => undefined,
        tell: () => undefined,
      },
    })
    expect(seededDirectories).toStrictEqual([NAMED_SANDBOX_DIRECTORY])
  })

  it('refuses a sandbox flag left without a directory', () => {
    expect(() => planOf([...SCRIPTED_SANDBOX_JSON_RUN, '--sandbox'])).toThrow(
      new MissingSandboxDirectoryValue(),
    )
  })

  it('leaves a live run on the PRDs directory it plans in', () => {
    expect(planOf(['--live', '--sandbox', NAMED_SANDBOX_DIRECTORY]).data).toBe('real')
  })
})
