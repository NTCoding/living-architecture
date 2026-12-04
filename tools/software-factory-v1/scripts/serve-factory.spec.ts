import { spawn } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { StageQuestionCliArgsUnreadable } from './ai-cli-stage-question-answering'
import {
  SANDBOX_ARTIFACTS_DIRECTORY,
  SANDBOX_DATABASE_PATH,
  SANDBOX_DIRECTORY,
  SANDBOX_ISSUES_PATH,
} from './seed-sandbox'
import {
  AssistantNotOnPath,
  MissingPortValue,
  UnreadablePort,
  agentCommandOf,
  announcementOf,
  bffCommandOf,
  epicDirectoriesIn,
  executableOnPath,
  factoryFullPlanOf,
  launchedProcessOf,
  runFactoryFull,
} from './serve-factory'

const FACTORY_DIRECTORY = path.resolve(process.cwd(), 'tools/software-factory-v1')
const LIVE_ARTIFACTS_DIRECTORY = path.join(FACTORY_DIRECTORY, 'artifacts/planning/PRDs')
const BFF_ENTRYPOINT = path.join(FACTORY_DIRECTORY, 'apps/bff/src/shell/main.ts')
const AGENT_ENTRYPOINT = path.join(FACTORY_DIRECTORY, 'scripts/mock-agent.ts')
const ASSISTANT_ARGS = [
  '--print',
  '--mode',
  'text',
  '--model',
  'opencode-go/deepseek-v4.1-flash',
  '--thinking',
  'high',
  '--no-tools',
]

interface RecordedCommand {
  readonly entrypoint: string
  readonly args: readonly string[]
  readonly environment: Readonly<Record<string, string>>
}

function temporaryDirectory(): string {
  return mkdtempSync(path.join(tmpdir(), 'factory-full-'))
}

function directoryWithAssistant(assistantName: string, mode: number): string {
  const directory = temporaryDirectory()
  const assistantPath = path.join(directory, assistantName)
  writeFileSync(assistantPath, '#!/bin/sh\nexit 0\n')
  chmodSync(assistantPath, mode)
  return directory
}

function assistantEnvironment(): Readonly<Record<string, string>> {
  return { PATH: directoryWithAssistant('pi', 0o755) }
}

function assistantArguments(configuredArguments: string) {
  return factoryFullPlanOf({
    argv: ['--live'],
    environment: {
      PATH: '',
      FACTORY_STAGE_QUESTION_CLI: process.execPath,
      FACTORY_STAGE_QUESTION_CLI_ARGS: configuredArguments,
    },
  })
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

describe('factoryFullPlanOf', () => {
  it('rehearses on the sandbox it seeds, with the fixture issue tracker', () => {
    expect(factoryFullPlanOf({ argv: [], environment: assistantEnvironment() })).toStrictEqual({
      mode: 'rehearsal',
      port: 4848,
      sandboxDirectory: SANDBOX_DIRECTORY,
      artifactsDirectory: SANDBOX_ARTIFACTS_DIRECTORY,
      telemetryDatabasePath: SANDBOX_DATABASE_PATH,
      issuesFilePath: SANDBOX_ISSUES_PATH,
      assistant: { command: 'pi', args: ASSISTANT_ARGS },
    })
  })

  it('plans the live run in the PRDs directory, with GitHub issues', () => {
    expect(
      factoryFullPlanOf({ argv: ['--live'], environment: assistantEnvironment() }),
    ).toStrictEqual({
      mode: 'live',
      port: 4848,
      artifactsDirectory: LIVE_ARTIFACTS_DIRECTORY,
      assistant: { command: 'pi', args: ASSISTANT_ARGS },
    })
  })

  it('listens on the port it was given', () => {
    expect(
      factoryFullPlanOf({
        argv: ['--live', '--port', '4952'],
        environment: assistantEnvironment(),
      }),
    ).toStrictEqual({
      mode: 'live',
      port: 4952,
      artifactsDirectory: LIVE_ARTIFACTS_DIRECTORY,
      assistant: { command: 'pi', args: ASSISTANT_ARGS },
    })
  })

  it('keeps the assistant a run already named', () => {
    const plan = factoryFullPlanOf({
      argv: ['--live'],
      environment: {
        PATH: '',
        FACTORY_STAGE_QUESTION_CLI: process.execPath,
        FACTORY_STAGE_QUESTION_CLI_ARGS: '["--answer"]',
      },
    })
    expect(plan.assistant).toStrictEqual({ command: process.execPath, args: ['--answer'] })
  })

  it('refuses to start when the assistant it would ask is not on PATH', () => {
    const emptySearchPath = temporaryDirectory()
    expect(() => factoryFullPlanOf({ argv: [], environment: { PATH: emptySearchPath } })).toThrow(
      new AssistantNotOnPath('pi'),
    )
  })

  it('refuses a port flag left without a number, and one that is no number', () => {
    expect(() =>
      factoryFullPlanOf({ argv: ['--live', '--port'], environment: assistantEnvironment() }),
    ).toThrow(new MissingPortValue())
    expect(() =>
      factoryFullPlanOf({
        argv: ['--live', '--port', 'forty'],
        environment: assistantEnvironment(),
      }),
    ).toThrow(new UnreadablePort('forty'))
  })

  it('refuses assistant arguments that are not a JSON array of words', () => {
    expect(() => assistantArguments('["--answer"')).toThrow(
      new StageQuestionCliArgsUnreadable('["--answer"'),
    )
    expect(() => assistantArguments('{"model":"pi"}')).toThrow(
      new StageQuestionCliArgsUnreadable('{"model":"pi"}'),
    )
  })

  it('ignores an assistant variable a run left empty', () => {
    const plan = factoryFullPlanOf({
      argv: ['--live'],
      environment: { ...assistantEnvironment(), FACTORY_STAGE_QUESTION_CLI: '' },
    })
    expect(plan.assistant).toStrictEqual({ command: 'pi', args: ASSISTANT_ARGS })
  })
})

describe('executableOnPath', () => {
  it('finds an executable name in the search path', () => {
    expect(executableOnPath('pi', assistantEnvironment()['PATH'])).toBe(true)
  })

  it('reads an absolute command as the file itself', () => {
    expect(executableOnPath(process.execPath, undefined)).toBe(true)
  })

  it('finds nothing in a search path the run did not set', () => {
    expect(executableOnPath('pi', undefined)).toBe(false)
  })

  it('passes over a file that is not executable, and a name nothing holds', () => {
    expect(executableOnPath('pi', directoryWithAssistant('pi', 0o644))).toBe(false)
    expect(executableOnPath('missing-assistant', temporaryDirectory())).toBe(false)
  })
})

describe('bffCommandOf', () => {
  it('serves the sandbox the rehearsal seeded, with the fixture issue tracker', () => {
    const plan = factoryFullPlanOf({ argv: [], environment: assistantEnvironment() })
    expect(bffCommandOf(plan)).toStrictEqual({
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
        '--port',
        '4848',
      ],
      environment: { NODE_OPTIONS: '--conditions=@living-architecture/source' },
    })
  })

  it('serves the live PRDs directory with GitHub issues and no sandbox files', () => {
    const plan = factoryFullPlanOf({ argv: ['--live'], environment: assistantEnvironment() })
    expect(bffCommandOf(plan)).toStrictEqual({
      entrypoint: BFF_ENTRYPOINT,
      args: [
        '--artifacts-dir',
        LIVE_ARTIFACTS_DIRECTORY,
        '--issue-tracker',
        'github',
        '--port',
        '4848',
      ],
      environment: { NODE_OPTIONS: '--conditions=@living-architecture/source' },
    })
  })
})

describe('agentCommandOf', () => {
  it('asks pi for every stage of the sandbox it rehearses in', () => {
    const plan = factoryFullPlanOf({ argv: [], environment: assistantEnvironment() })
    expect(agentCommandOf(plan)).toStrictEqual({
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
        FACTORY_STAGE_QUESTION_CLI_ARGS: JSON.stringify(ASSISTANT_ARGS),
      },
    })
  })

  it('writes the live bindings into real GitHub issues', () => {
    const plan = factoryFullPlanOf({ argv: ['--live'], environment: assistantEnvironment() })
    expect(agentCommandOf(plan).args).toStrictEqual([
      '--artifacts-dir',
      LIVE_ARTIFACTS_DIRECTORY,
      '--issue-tracker',
      'github',
    ])
  })

  it('leaves the assistant the run configured in the agent it starts', () => {
    const plan = factoryFullPlanOf({
      argv: ['--live'],
      environment: {
        PATH: '',
        FACTORY_STAGE_QUESTION_CLI: process.execPath,
        FACTORY_STAGE_QUESTION_CLI_ARGS: '["--answer"]',
      },
    })
    expect(agentCommandOf(plan).environment).toStrictEqual({
      NODE_OPTIONS: '--conditions=@living-architecture/source',
      FACTORY_STAGE_QUESTION_CLI: process.execPath,
      FACTORY_STAGE_QUESTION_CLI_ARGS: '["--answer"]',
    })
  })
})

describe('announcementOf', () => {
  it('names the address, the sandbox, the demo epic, the assistant and how to stop', () => {
    const plan = factoryFullPlanOf({
      argv: ['--port', '4952'],
      environment: assistantEnvironment(),
    })
    expect(announcementOf(plan, ['cross-repo-graph-linking', 'software-factory-ux'])).toStrictEqual(
      [
        'The factory is up at http://127.0.0.1:4952/.',
        `Sandbox: ${SANDBOX_DIRECTORY}`,
        'Epic to open: http://127.0.0.1:4952/epics/software-factory-ux',
        `Assistant: pi ${ASSISTANT_ARGS.join(' ')}`,
        'Stop it with Ctrl-C.',
      ],
    )
  })

  it('opens the first epic when the sandbox seeded no demo epic', () => {
    const plan = factoryFullPlanOf({ argv: ['--live'], environment: assistantEnvironment() })
    expect(announcementOf(plan, ['eclair-filters', 'pr-architecture-diff-summaries'])[1]).toBe(
      'Epic to open: http://127.0.0.1:4848/epics/eclair-filters',
    )
    expect(announcementOf(plan, [])[1]).toBe('No epic yet: create one in the app.')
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
  it('seeds the sandbox before it builds and starts anything', () => {
    const recording = recordingRuntime(['software-factory-ux'])
    runFactoryFull({ argv: [], environment: assistantEnvironment(), runtime: recording.runtime })
    expect(recording.steps).toStrictEqual([
      `seed ${SANDBOX_DIRECTORY}`,
      'build the web app',
      'launch main.ts',
      'launch mock-agent.ts',
      `list the epics of ${SANDBOX_ARTIFACTS_DIRECTORY}`,
    ])
  })

  it('starts the BFF and the agent on the run it planned', () => {
    const recording = recordingRuntime(['software-factory-ux'])
    runFactoryFull({
      argv: ['--live', '--port', '4952'],
      environment: assistantEnvironment(),
      runtime: recording.runtime,
    })
    expect(recording.launched.map((command) => command.entrypoint)).toStrictEqual([
      BFF_ENTRYPOINT,
      AGENT_ENTRYPOINT,
    ])
  })

  it('never seeds the sandbox of a live run', () => {
    const recording = recordingRuntime([])
    runFactoryFull({
      argv: ['--live'],
      environment: assistantEnvironment(),
      runtime: recording.runtime,
    })
    expect(recording.steps).toStrictEqual([
      'build the web app',
      'launch main.ts',
      'launch mock-agent.ts',
      `list the epics of ${LIVE_ARTIFACTS_DIRECTORY}`,
    ])
  })

  it('tells the owner where the factory is and which epic to open', () => {
    const recording = recordingRuntime(['software-factory-ux'])
    runFactoryFull({ argv: [], environment: assistantEnvironment(), runtime: recording.runtime })
    expect(recording.toldLines).toStrictEqual([
      [
        'The factory is up at http://127.0.0.1:4848/.',
        `Sandbox: ${SANDBOX_DIRECTORY}`,
        'Epic to open: http://127.0.0.1:4848/epics/software-factory-ux',
        `Assistant: pi ${ASSISTANT_ARGS.join(' ')}`,
        'Stop it with Ctrl-C.',
      ],
    ])
  })

  it('stops the agent and the BFF when the command is interrupted', () => {
    const recording = recordingRuntime(['software-factory-ux'])
    runFactoryFull({ argv: [], environment: assistantEnvironment(), runtime: recording.runtime })
    recording.interruptions[0]?.()
    expect(recording.stopped).toStrictEqual(['mock-agent.ts', 'main.ts'])
  })

  it('stops the agent and reports the code when the BFF stops', () => {
    const recording = recordingRuntime(['software-factory-ux'])
    runFactoryFull({ argv: [], environment: assistantEnvironment(), runtime: recording.runtime })
    recording.stopListeners[0]?.(1)
    expect(recording.stopped).toStrictEqual(['mock-agent.ts', 'main.ts'])
    expect(recording.exitCodes).toStrictEqual([1])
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
