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
  it('builds BFF args for sandbox artifacts, telemetry database, fixture issues', () => {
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
        '--agent',
        'pi',
        '--port',
        '4848',
      ],
      environment: { NODE_OPTIONS: '--conditions=@living-architecture/source' },
      workingDirectory: REPOSITORY_ROOT,
      startsChildProcesses: false,
    })
  })

  it('builds BFF args for live PRDs with GitHub issues omitting telemetry database', () => {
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

  it('serves the real PRDs with the JSON issues file of the run itself', () => {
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

  it('keeps the sandbox telemetry while the issues come from GitHub', () => {
    expect(bffCommandOf(planOf(SCRIPTED_SANDBOX_GITHUB_RUN)).args).toStrictEqual([
      '--artifacts-dir',
      SANDBOX_ARTIFACTS_DIRECTORY,
      '--mastra-db',
      SANDBOX_DATABASE_PATH,
      '--issue-tracker',
      'github',
      '--agent',
      'pi',
      '--port',
      '4848',
    ])
  })
})

describe('piAgentCommandOf', () => {
  it('asks pi for every stage, with nothing else to run', () => {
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

  it('writes the pi bindings into the GitHub issues it was pointed at', () => {
    expect(piAgentCommandOf(planOf(SCRIPTED_SANDBOX_GITHUB_RUN)).args).toStrictEqual([
      '--artifacts-dir',
      SANDBOX_ARTIFACTS_DIRECTORY,
      '--issue-tracker',
      'github',
    ])
  })
})
