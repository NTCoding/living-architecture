import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { MissingSandboxDirectoryValue } from './seed-sandbox'
import {
  announcementOf,
  agentCommandOf,
  bffCommandOf,
  factoryFullPlanOf,
  runFactoryFull,
} from './serve-factory'

const NAMED_SANDBOX_DIRECTORY = path.join(tmpdir(), 'sf-sandbox-option')
const NAMED_SANDBOX_PATHS = {
  artifactsDirectory: path.join(NAMED_SANDBOX_DIRECTORY, 'artifacts/planning/PRDs'),
  telemetryDatabasePath: path.join(NAMED_SANDBOX_DIRECTORY, '.factory/mastra.db'),
  issuesFilePath: path.join(NAMED_SANDBOX_DIRECTORY, '.factory/issues.json'),
}

function assistantEnvironment(): Readonly<Record<string, string>> {
  return {
    PATH: '',
    FACTORY_STAGE_QUESTION_CLI: process.execPath,
    FACTORY_STAGE_QUESTION_CLI_ARGS: '[]',
  }
}

function planOf(argv: readonly string[]) {
  return factoryFullPlanOf({ argv, environment: assistantEnvironment() })
}

describe('the sandbox a rehearsal names', () => {
  it('seeds and serves the directory it was given', () => {
    expect(planOf(['--sandbox', NAMED_SANDBOX_DIRECTORY])).toStrictEqual({
      mode: 'rehearsal',
      port: 4848,
      sandboxDirectory: NAMED_SANDBOX_DIRECTORY,
      ...NAMED_SANDBOX_PATHS,
      assistant: { command: process.execPath, args: [] },
    })
  })

  it('hands the named sandbox to the BFF and the agent it starts', () => {
    const plan = planOf(['--sandbox', NAMED_SANDBOX_DIRECTORY])
    expect(bffCommandOf(plan).args).toContain(NAMED_SANDBOX_PATHS.artifactsDirectory)
    expect(agentCommandOf(plan).args).toContain(NAMED_SANDBOX_PATHS.issuesFilePath)
  })

  it('tells the owner which sandbox the run seeded', () => {
    expect(announcementOf(planOf(['--sandbox', NAMED_SANDBOX_DIRECTORY]), [])).toStrictEqual([
      'The factory is up at http://127.0.0.1:4848/.',
      `Sandbox: ${NAMED_SANDBOX_DIRECTORY}`,
      'No epic yet: create one in the app.',
      `Assistant: ${process.execPath}`,
      'Stop it with Ctrl-C.',
    ])
  })

  it('seeds the named sandbox rather than the fixed one', () => {
    const seededDirectories: string[] = []
    runFactoryFull({
      argv: ['--sandbox', NAMED_SANDBOX_DIRECTORY],
      environment: assistantEnvironment(),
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
    expect(() => planOf(['--sandbox'])).toThrow(new MissingSandboxDirectoryValue())
  })

  it('leaves a live run on the PRDs directory it plans in', () => {
    expect(planOf(['--live', '--sandbox', NAMED_SANDBOX_DIRECTORY]).mode).toBe('live')
  })
})
