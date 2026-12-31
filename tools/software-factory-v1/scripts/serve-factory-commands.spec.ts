import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { factoryFullPlanOf } from './factory-full-plan'
import {
  SANDBOX_ARTIFACTS_DIRECTORY,
  SANDBOX_DATABASE_PATH,
  SANDBOX_ISSUES_PATH,
  sandboxPathsIn,
} from './seed-sandbox'
import { bffCommandOf, piAgentCommandOf } from './serve-factory'

const REPOSITORY_ROOT = path.resolve(process.cwd())
const FACTORY_DIRECTORY = path.join(REPOSITORY_ROOT, 'tools/software-factory-v1')
const LIVE_ARTIFACTS_DIRECTORY = path.join(FACTORY_DIRECTORY, 'artifacts/planning/PRDs')
const BFF_ENTRYPOINT = path.join(FACTORY_DIRECTORY, 'apps/bff/src/shell/main.ts')
const STAND_IN_FACTORY = path.join(FACTORY_DIRECTORY, 'scripts/stand-in-factory.ts')
const AGENT_ENTRYPOINT = path.join(FACTORY_DIRECTORY, 'scripts/mock-agent.ts')
const SCRIPTED_SANDBOX_JSON_RUN: readonly string[] = [
  '--agent=pi',
  '--data=sandbox',
  '--issues=json',
]
const SCRIPTED_REAL_JSON_RUN: readonly string[] = ['--agent=pi', '--data=real', '--issues=json']
const SCRIPTED_SANDBOX_GITHUB_RUN: readonly string[] = [
  '--agent=pi',
  '--data=sandbox',
  '--issues=github',
]

function temporaryDirectory(): string {
  return mkdtempSync(path.join(tmpdir(), 'factory-full-'))
}

function planOf(argv: readonly string[]) {
  return factoryFullPlanOf({ argv })
}

describe('bffCommandOf', () => {
  it('returns the BFF command of a sandbox run with JSON issues', () => {
    expect(bffCommandOf(planOf(SCRIPTED_SANDBOX_JSON_RUN))).toStrictEqual({
      entrypoint: BFF_ENTRYPOINT,
      args: [
        '--artifacts-dir',
        SANDBOX_ARTIFACTS_DIRECTORY,
        '--mastra-db',
        SANDBOX_DATABASE_PATH,
        '--issue-tracker',
        'fixture',
        '--issues-file',
        SANDBOX_ISSUES_PATH,
        '--factory-script',
        STAND_IN_FACTORY,
        '--agent',
        'pi',
        '--port',
        '4848',
      ],
      environment: {
        NODE_OPTIONS: '--conditions=@living-architecture/source',
        STAND_IN_FACTORY_DATABASE: SANDBOX_DATABASE_PATH,
        STAND_IN_FACTORY_ISSUES: SANDBOX_ISSUES_PATH,
      },
      workingDirectory: REPOSITORY_ROOT,
      startsChildProcesses: false,
    })
  })

  it('returns the BFF command of a live run without a telemetry database', () => {
    expect(bffCommandOf(planOf(['--live']))).toStrictEqual({
      entrypoint: BFF_ENTRYPOINT,
      args: [
        '--artifacts-dir',
        LIVE_ARTIFACTS_DIRECTORY,
        '--issue-tracker',
        'github',
        '--agent',
        'connected',
        '--port',
        '4848',
      ],
      environment: { NODE_OPTIONS: '--conditions=@living-architecture/source' },
      workingDirectory: REPOSITORY_ROOT,
      startsChildProcesses: false,
    })
  })

  it('passes the real PRDs directory and the JSON issues file of the named sandbox', () => {
    const sandboxDirectory = temporaryDirectory()
    const plan = planOf([...SCRIPTED_REAL_JSON_RUN, '--sandbox', sandboxDirectory])
    expect(bffCommandOf(plan).args).toStrictEqual([
      '--artifacts-dir',
      LIVE_ARTIFACTS_DIRECTORY,
      '--issue-tracker',
      'fixture',
      '--issues-file',
      sandboxPathsIn(sandboxDirectory).issuesFilePath,
      '--agent',
      'pi',
      '--port',
      '4848',
    ])
  })

  it('passes the sandbox telemetry database when the issues are in GitHub', () => {
    expect(bffCommandOf(planOf(SCRIPTED_SANDBOX_GITHUB_RUN)).args).toStrictEqual([
      '--artifacts-dir',
      SANDBOX_ARTIFACTS_DIRECTORY,
      '--mastra-db',
      SANDBOX_DATABASE_PATH,
      '--issue-tracker',
      'github',
      '--factory-script',
      STAND_IN_FACTORY,
      '--agent',
      'pi',
      '--port',
      '4848',
    ])
  })

  it('passes the PRDs directory in --artifacts-dir', () => {
    const plan = planOf(['--live', '--artifacts-dir', 'docs/project/PRD'])

    expect(bffCommandOf(plan).args).toContain('docs/project/PRD')
  })
})

describe('piAgentCommandOf', () => {
  it('returns the command that asks pi for every stage', () => {
    expect(piAgentCommandOf(planOf(SCRIPTED_SANDBOX_JSON_RUN))).toStrictEqual({
      entrypoint: AGENT_ENTRYPOINT,
      args: [
        '--artifacts-dir',
        SANDBOX_ARTIFACTS_DIRECTORY,
        '--issue-tracker',
        'fixture',
        '--issues-file',
        SANDBOX_ISSUES_PATH,
      ],
      environment: {
        NODE_OPTIONS: '--conditions=@living-architecture/source',
        FACTORY_STAGE_QUESTION_CLI: 'pi',
        FACTORY_STAGE_QUESTION_CLI_ARGS:
          '["--print","--mode","text","--model","opencode-go/deepseek-v4.1-flash","--thinking","high","--no-tools"]',
      },
      workingDirectory: REPOSITORY_ROOT,
      startsChildProcesses: false,
    })
  })

  it('passes the GitHub issue tracker without an issues file', () => {
    expect(piAgentCommandOf(planOf(SCRIPTED_SANDBOX_GITHUB_RUN)).args).toStrictEqual([
      '--artifacts-dir',
      SANDBOX_ARTIFACTS_DIRECTORY,
      '--issue-tracker',
      'github',
    ])
  })
})
