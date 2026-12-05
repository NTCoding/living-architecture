import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { MissingRunShape, factoryFullPlanOf } from './factory-full-plan'
import {
  SANDBOX_ARTIFACTS_DIRECTORY,
  SANDBOX_DATABASE_PATH,
  SANDBOX_DIRECTORY,
  SANDBOX_ISSUES_PATH,
  sandboxPathsIn,
} from './seed-sandbox'
import {
  announcementOf,
  bffCommandOf,
  epicDirectoriesIn,
  launchedProcessOf,
  runFactoryFull,
  piAgentCommandOf,
} from './serve-factory'

const FACTORY_DIRECTORY = path.resolve(process.cwd(), 'tools/software-factory-v1')
const LIVE_ARTIFACTS_DIRECTORY = path.join(FACTORY_DIRECTORY, 'artifacts/planning/PRDs')
const BFF_ENTRYPOINT = path.join(FACTORY_DIRECTORY, 'apps/bff/src/shell/main.ts')
const AGENT_ENTRYPOINT = path.join(FACTORY_DIRECTORY, 'scripts/mock-agent.ts')
const AGENT_SKILL_FILE = path.join(FACTORY_DIRECTORY, 'skills/connect-to-factory/SKILL.md')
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
const SCRIPTED_REAL_GITHUB_RUN: readonly string[] = ['--agent=pi', '--data=real', '--issues=github']

interface RecordedCommand {
  readonly entrypoint: string
  readonly args: readonly string[]
  readonly environment: Readonly<Record<string, string>>
}

function temporaryDirectory(): string {
  return mkdtempSync(path.join(tmpdir(), 'factory-full-'))
}

function planOf(argv: readonly string[]) {
  return factoryFullPlanOf({ argv })
}

function stoppedCodeOf(launched: {
  readonly whenStopped: (listener: (exitCode: number) => void) => void
}): Promise<number> {
  return new Promise<number>((resolve) => {
    launched.whenStopped(resolve)
  })
}

function recordingRuntime(epicSlugs: readonly string[]) {
  const steps: string[] = []
  const launched: RecordedCommand[] = []
  const stopped: string[] = []
  const exitCodes: number[] = []
  const toldLines: (readonly string[])[] = []
  const interruptions: (() => void)[] = []
  const stopListeners: ((exitCode: number) => void)[] = []
  const runtime = {
    buildWebApp: () => steps.push('build the web app'),
    seedSandbox: (sandboxDirectory: string) => steps.push(`seed ${sandboxDirectory}`),
    epicSlugsIn: (artifactsDirectory: string) => {
      steps.push(`list the epics of ${artifactsDirectory}`)
      return epicSlugs
    },
    launch: (command: RecordedCommand) => {
      steps.push(`launch ${path.basename(command.entrypoint)}`)
      launched.push(command)
      return {
        stop: () => {
          stopped.push(path.basename(command.entrypoint))
        },
        whenStopped: (listener: (exitCode: number) => void) => {
          stopListeners.push(listener)
        },
      }
    },
    onInterrupt: (stop: () => void) => {
      interruptions.push(stop)
    },
    finishWith: (exitCode: number) => {
      exitCodes.push(exitCode)
    },
    tell: (lines: readonly string[]) => {
      toldLines.push(lines)
    },
  }
  return { runtime, steps, launched, stopped, exitCodes, toldLines, interruptions, stopListeners }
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

describe('announcementOf', () => {
  it('announces pi agent, sandbox directory, fixture issues, target epic URL', () => {
    const plan = planOf([...SCRIPTED_SANDBOX_JSON_RUN, '--port', '4952'])
    expect(announcementOf(plan, ['cross-repo-graph-linking', 'software-factory-ux'])).toStrictEqual(
      [
        'The factory is up at http://127.0.0.1:4952/.',
        'Agent: pi, started by this run for testing.',
        `Data: ${SANDBOX_ARTIFACTS_DIRECTORY}, a seeded sandbox`,
        `Issues: JSON in ${SANDBOX_ISSUES_PATH}`,
        'Epic to open: http://127.0.0.1:4952/epics/software-factory-ux',
        'Stop it with Ctrl-C.',
      ],
    )
  })

  it('says which of the three switches is real when the run is live', () => {
    expect(announcementOf(planOf(['--live']), ['software-factory-ux'])).toStrictEqual([
      'The factory is up at http://127.0.0.1:4848/.',
      'Agent: the agent you connect. You run `pnpm --silent agent-connect` beside this run.',
      `Agent skill: ${AGENT_SKILL_FILE}`,
      `Data: ${LIVE_ARTIFACTS_DIRECTORY}, the real PRDs`,
      'Issues: GitHub, in this repository',
      'Epic to open: http://127.0.0.1:4848/epics/software-factory-ux',
      'Stop it with Ctrl-C.',
    ])
  })

  it('announces real PRDs alongside GitHub issues when pi runs standalone', () => {
    expect(announcementOf(planOf(SCRIPTED_REAL_GITHUB_RUN), [])).toStrictEqual([
      'The factory is up at http://127.0.0.1:4848/.',
      'Agent: pi, started by this run for testing.',
      `Data: ${LIVE_ARTIFACTS_DIRECTORY}, the real PRDs`,
      'Issues: GitHub, in this repository',
      'No epic yet: create one in the app.',
      'Stop it with Ctrl-C.',
    ])
  })

  it('names the JSON issues file of the sandbox the run keeps', () => {
    const sandboxDirectory = temporaryDirectory()
    const plan = planOf([...SCRIPTED_REAL_JSON_RUN, '--sandbox', sandboxDirectory])
    expect(announcementOf(plan, [])[3]).toBe(
      `Issues: JSON in ${sandboxPathsIn(sandboxDirectory).issuesFilePath}`,
    )
  })

  it('opens the first epic when the sandbox seeded no demo epic', () => {
    const plan = planOf(['--live'])
    expect(announcementOf(plan, ['eclair-filters', 'pr-architecture-diff-summaries'])[5]).toBe(
      'Epic to open: http://127.0.0.1:4848/epics/eclair-filters',
    )
    expect(announcementOf(plan, [])[5]).toBe('No epic yet: create one in the app.')
  })
})

describe('epicDirectoriesIn', () => {
  it('names the epic directories an artifacts directory holds', () => {
    const artifactsDirectory = temporaryDirectory()
    mkdirSync(path.join(artifactsDirectory, 'zulu-epic'))
    mkdirSync(path.join(artifactsDirectory, 'alpha-epic'))
    writeFileSync(path.join(artifactsDirectory, '.gitkeep'), '')
    expect(epicDirectoriesIn(artifactsDirectory)).toStrictEqual(['alpha-epic', 'zulu-epic'])
  })
})

describe('runFactoryFull', () => {
  it('seeds sandbox before building web app or launching child processes', () => {
    const recording = recordingRuntime(['software-factory-ux'])
    runFactoryFull({ argv: SCRIPTED_SANDBOX_JSON_RUN, runtime: recording.runtime })
    expect(recording.steps).toStrictEqual([
      `seed ${SANDBOX_DIRECTORY}`,
      'build the web app',
      'launch main.ts',
      'launch mock-agent.ts',
      `list the epics of ${SANDBOX_ARTIFACTS_DIRECTORY}`,
    ])
  })

  it('never seeds the sandbox of a run that reads the real PRDs', () => {
    const recording = recordingRuntime([])
    runFactoryFull({ argv: SCRIPTED_REAL_GITHUB_RUN, runtime: recording.runtime })
    expect(recording.steps).toStrictEqual([
      'build the web app',
      'launch main.ts',
      'launch mock-agent.ts',
      `list the epics of ${LIVE_ARTIFACTS_DIRECTORY}`,
    ])
  })

  it("starts no agent of its own when the run connects the person's own agent", () => {
    const recording = recordingRuntime([])
    runFactoryFull({ argv: ['--live', '--port', '4952'], runtime: recording.runtime })
    expect(recording.steps).toStrictEqual([
      'build the web app',
      'launch main.ts',
      `list the epics of ${LIVE_ARTIFACTS_DIRECTORY}`,
    ])
    expect(recording.launched.map((command) => command.entrypoint)).toStrictEqual([BFF_ENTRYPOINT])
  })

  it('tells user factory URL, config summary, target epic URL', () => {
    const recording = recordingRuntime(['software-factory-ux'])
    runFactoryFull({ argv: SCRIPTED_SANDBOX_JSON_RUN, runtime: recording.runtime })
    expect(recording.toldLines).toStrictEqual([
      [
        'The factory is up at http://127.0.0.1:4848/.',
        'Agent: pi, started by this run for testing.',
        `Data: ${SANDBOX_ARTIFACTS_DIRECTORY}, a seeded sandbox`,
        `Issues: JSON in ${SANDBOX_ISSUES_PATH}`,
        'Epic to open: http://127.0.0.1:4848/epics/software-factory-ux',
        'Stop it with Ctrl-C.',
      ],
    ])
  })

  it('stops agent then BFF child processes on interrupt signal', () => {
    const recording = recordingRuntime(['software-factory-ux'])
    runFactoryFull({ argv: SCRIPTED_SANDBOX_JSON_RUN, runtime: recording.runtime })
    recording.interruptions[0]?.()
    expect(recording.stopped).toStrictEqual(['mock-agent.ts', 'main.ts'])
  })

  it('stops only the BFF when a run that connects its own agent is interrupted', () => {
    const recording = recordingRuntime(['software-factory-ux'])
    runFactoryFull({ argv: ['--live'], runtime: recording.runtime })
    recording.interruptions[0]?.()
    expect(recording.stopped).toStrictEqual(['main.ts'])
  })

  it('stops agent exiting with failure code when BFF process stops', () => {
    const recording = recordingRuntime(['software-factory-ux'])
    runFactoryFull({ argv: SCRIPTED_SANDBOX_JSON_RUN, runtime: recording.runtime })
    recording.stopListeners[0]?.(1)
    expect(recording.stopped).toStrictEqual(['mock-agent.ts', 'main.ts'])
    expect(recording.exitCodes).toStrictEqual([1])
  })

  it('refuses to start a run that names no switch, before it builds anything', () => {
    const recording = recordingRuntime([])
    expect(() => runFactoryFull({ argv: [], runtime: recording.runtime })).toThrow(
      new MissingRunShape(),
    )
    expect(recording.steps).toStrictEqual([])
  })
})

describe('launchedProcessOf', () => {
  it('reports the code a process stopped with on its own', async () => {
    const launched = launchedProcessOf(spawn(process.execPath, ['-e', 'process.exit(4)']))
    expect(await stoppedCodeOf(launched)).toBe(4)
  })

  it('stops a process that is still running, and reports it as a failure', async () => {
    const launched = launchedProcessOf(
      spawn(process.execPath, ['-e', 'setTimeout(() => undefined, 20000)']),
    )
    const reported = stoppedCodeOf(launched)
    launched.stop()
    expect(await reported).toBe(1)
  })
})
