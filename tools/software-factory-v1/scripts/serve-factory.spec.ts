import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { MissingRunShape, factoryFullPlanOf } from './factory-full-plan'
import {
  SANDBOX_ARTIFACTS_DIRECTORY,
  SANDBOX_DIRECTORY,
  SANDBOX_ISSUES_PATH,
  sandboxPathsIn,
} from './seed-sandbox'
import {
  UnansweredWebApp,
  announcementOf,
  epicDirectoriesIn,
  runFactoryFull,
} from './serve-factory'
import { UnusablePlanningDirectory } from './planning-directory'

const requireFromHere = createRequire(import.meta.url)
const REPOSITORY_ROOT = path.resolve(process.cwd())
const FACTORY_DIRECTORY = path.join(REPOSITORY_ROOT, 'tools/software-factory-v1')
const LIVE_ARTIFACTS_DIRECTORY = path.join(FACTORY_DIRECTORY, 'artifacts/planning/PRDs')
const BFF_ENTRYPOINT = path.join(FACTORY_DIRECTORY, 'apps/bff/src/shell/main.ts')
const AGENT_SKILL_FILE = path.join(FACTORY_DIRECTORY, 'skills/connect-to-factory/SKILL.md')
const VITE_ENTRYPOINT = path.join(
  path.dirname(requireFromHere.resolve('vite/package.json')),
  'bin',
  'vite.js',
)
const VITE_SERVED_ADDRESS = 'http://127.0.0.1:5179/'
const SCRIPTED_SANDBOX_JSON_RUN: readonly string[] = [
  '--agent=pi',
  '--data=sandbox',
  '--issues=json',
]
const SCRIPTED_REAL_JSON_RUN: readonly string[] = ['--agent=pi', '--data=real', '--issues=json']
const SCRIPTED_REAL_GITHUB_RUN: readonly string[] = ['--agent=pi', '--data=real', '--issues=github']

interface RecordedCommand {
  readonly entrypoint: string
  readonly args: readonly string[]
  readonly environment: Readonly<Record<string, string>>
  readonly workingDirectory: string
  readonly startsChildProcesses: boolean
}

function temporaryDirectory(): string {
  return mkdtempSync(path.join(tmpdir(), 'factory-full-'))
}

function planOf(argv: readonly string[]) {
  return factoryFullPlanOf({ argv })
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
    waitUntilWebAppAnswers: (address: string) => {
      steps.push(`wait for ${address}`)
      return Promise.resolve()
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

describe('announcementOf', () => {
  it('announces pi agent, sandbox directory, fixture issues, target epic URL', () => {
    const plan = planOf([...SCRIPTED_SANDBOX_JSON_RUN, '--port', '4952'])
    expect(announcementOf(plan, ['cross-repo-graph-linking', 'software-factory-ux'])).toStrictEqual(
      [
        `The factory is up at ${VITE_SERVED_ADDRESS}.`,
        'Agent: pi, started by this run for testing.',
        `Data: ${SANDBOX_ARTIFACTS_DIRECTORY}, a seeded sandbox`,
        `Issues: JSON in ${SANDBOX_ISSUES_PATH}`,
        `Epic to open: ${VITE_SERVED_ADDRESS}epics/software-factory-ux`,
        'Stop it with Ctrl-C.',
      ],
    )
  })

  it('says which of the three switches is real when the run is live', () => {
    expect(announcementOf(planOf(['--live']), ['software-factory-ux'])).toStrictEqual([
      `The factory is up at ${VITE_SERVED_ADDRESS}.`,
      'Agent: the agent you connect. You run `pnpm --silent agent-connect` beside this run.',
      `Agent skill: ${AGENT_SKILL_FILE}`,
      `Data: ${LIVE_ARTIFACTS_DIRECTORY}, the real PRDs`,
      'Issues: GitHub, in this repository',
      `Epic to open: ${VITE_SERVED_ADDRESS}epics/software-factory-ux`,
      'Stop it with Ctrl-C.',
    ])
  })

  it('names the BFF address when the BFF serves the bundle the run built', () => {
    expect(
      announcementOf(planOf(['--live', '--release', '--port', '4952']), ['software-factory-ux']),
    ).toStrictEqual([
      'The factory is up at http://127.0.0.1:4952/.',
      'Agent: the agent you connect. You run `pnpm --silent agent-connect` beside this run.',
      `Agent skill: ${AGENT_SKILL_FILE}`,
      `Data: ${LIVE_ARTIFACTS_DIRECTORY}, the real PRDs`,
      'Issues: GitHub, in this repository',
      'Epic to open: http://127.0.0.1:4952/epics/software-factory-ux',
      'Stop it with Ctrl-C.',
    ])
  })

  it('announces real PRDs alongside GitHub issues when pi runs standalone', () => {
    expect(announcementOf(planOf(SCRIPTED_REAL_GITHUB_RUN), [])).toStrictEqual([
      `The factory is up at ${VITE_SERVED_ADDRESS}.`,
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
      `Epic to open: ${VITE_SERVED_ADDRESS}epics/eclair-filters`,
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
  it('seeds the sandbox, starts the BFF, serves the sources, then starts the agent', async () => {
    const recording = recordingRuntime(['software-factory-ux'])
    await runFactoryFull({ argv: SCRIPTED_SANDBOX_JSON_RUN, runtime: recording.runtime })
    expect(recording.steps).toStrictEqual([
      `seed ${SANDBOX_DIRECTORY}`,
      'launch main.ts',
      'launch vite.js',
      `wait for ${VITE_SERVED_ADDRESS}`,
      'launch mock-agent.ts',
      `list the epics of ${SANDBOX_ARTIFACTS_DIRECTORY}`,
    ])
  })

  it('serves the sources without compiling the app first', async () => {
    const recording = recordingRuntime([])
    await runFactoryFull({ argv: SCRIPTED_REAL_GITHUB_RUN, runtime: recording.runtime })
    expect(recording.steps).toStrictEqual([
      'launch main.ts',
      'launch vite.js',
      `wait for ${VITE_SERVED_ADDRESS}`,
      'launch mock-agent.ts',
      `list the epics of ${LIVE_ARTIFACTS_DIRECTORY}`,
    ])
  })

  it('compiles the app before the BFF when the run serves the released bundle', async () => {
    const recording = recordingRuntime([])
    await runFactoryFull({
      argv: [...SCRIPTED_REAL_GITHUB_RUN, '--release'],
      runtime: recording.runtime,
    })
    expect(recording.steps).toStrictEqual([
      'build the web app',
      'launch main.ts',
      'launch mock-agent.ts',
      `list the epics of ${LIVE_ARTIFACTS_DIRECTORY}`,
    ])
  })

  it("starts no agent of its own when the run connects the person's own agent", async () => {
    const recording = recordingRuntime([])
    await runFactoryFull({ argv: ['--live', '--port', '4952'], runtime: recording.runtime })
    expect(recording.launched.map((command) => command.entrypoint)).toStrictEqual([
      BFF_ENTRYPOINT,
      VITE_ENTRYPOINT,
    ])
  })

  it('tells the person the address of the Vite that serves the sources', async () => {
    const recording = recordingRuntime(['software-factory-ux'])
    await runFactoryFull({ argv: SCRIPTED_SANDBOX_JSON_RUN, runtime: recording.runtime })
    expect(recording.toldLines).toStrictEqual([
      [
        `The factory is up at ${VITE_SERVED_ADDRESS}.`,
        'Agent: pi, started by this run for testing.',
        `Data: ${SANDBOX_ARTIFACTS_DIRECTORY}, a seeded sandbox`,
        `Issues: JSON in ${SANDBOX_ISSUES_PATH}`,
        `Epic to open: ${VITE_SERVED_ADDRESS}epics/software-factory-ux`,
        'Stop it with Ctrl-C.',
      ],
    ])
  })

  it('stops the agent, the Vite that served the sources, then the BFF on interrupt', async () => {
    const recording = recordingRuntime(['software-factory-ux'])
    await runFactoryFull({ argv: SCRIPTED_SANDBOX_JSON_RUN, runtime: recording.runtime })
    recording.interruptions[0]?.()
    expect(recording.stopped).toStrictEqual(['mock-agent.ts', 'vite.js', 'main.ts'])
  })

  it('stops only the BFF when a run that connects its own agent is interrupted', async () => {
    const recording = recordingRuntime(['software-factory-ux'])
    await runFactoryFull({ argv: ['--live', '--release'], runtime: recording.runtime })
    recording.interruptions[0]?.()
    expect(recording.stopped).toStrictEqual(['main.ts'])
  })

  it('stops agent exiting with failure code when BFF process stops', async () => {
    const recording = recordingRuntime(['software-factory-ux'])
    await runFactoryFull({ argv: SCRIPTED_SANDBOX_JSON_RUN, runtime: recording.runtime })
    recording.stopListeners[0]?.(1)
    expect(recording.stopped).toStrictEqual(['mock-agent.ts', 'vite.js', 'main.ts'])
    expect(recording.exitCodes).toStrictEqual([1])
  })

  it('stops the BFF when the page never answers', async () => {
    const stopped: string[] = []
    const steps: string[] = []
    const runtime = {
      buildWebApp: () => undefined,
      seedSandbox: () => undefined,
      epicSlugsIn: () => [],
      launch: (command: RecordedCommand) => ({
        stop: () => {
          stopped.push(path.basename(command.entrypoint))
        },
        whenStopped: () => undefined,
      }),
      waitUntilWebAppAnswers: (address: string) => {
        steps.push(`wait for ${address}`)
        return Promise.reject(new UnansweredWebApp(address, 2))
      },
      onInterrupt: () => undefined,
      finishWith: () => undefined,
      tell: () => undefined,
    }
    await expect(runFactoryFull({ argv: SCRIPTED_SANDBOX_JSON_RUN, runtime })).rejects.toThrow(
      UnansweredWebApp,
    )
    expect(stopped).toStrictEqual(['vite.js', 'main.ts'])
    expect(steps).toStrictEqual([`wait for ${VITE_SERVED_ADDRESS}`])
  })

  it('refuses to start a run that names no switch, before it builds anything', async () => {
    const recording = recordingRuntime([])
    await expect(runFactoryFull({ argv: [], runtime: recording.runtime })).rejects.toThrow(
      new MissingRunShape(),
    )
    expect(recording.steps).toStrictEqual([])
  })

  it('refuses, in one sentence, a planning directory that is not there, before it starts anything', async () => {
    const missing = path.join(temporaryDirectory(), 'no-such-planning-directory')
    const recording = recordingRuntime([])
    const refusal = runFactoryFull({
      argv: [...SCRIPTED_REAL_GITHUB_RUN, '--artifacts-dir', missing],
      runtime: recording.runtime,
    })
    await expect(refusal).rejects.toThrow(UnusablePlanningDirectory)
    await expect(refusal).rejects.toThrow(
      `The planning directory ${missing} is not there, so point --artifacts-dir at the folder that holds the epics.`,
    )
    expect(recording.steps).toStrictEqual([])
  })

  it('refuses, in one sentence, a planning directory that is a file', async () => {
    const file = path.join(temporaryDirectory(), 'planning.md')
    writeFileSync(file, '')
    const recording = recordingRuntime([])
    const refusal = runFactoryFull({
      argv: [...SCRIPTED_REAL_GITHUB_RUN, '--artifacts-dir', file],
      runtime: recording.runtime,
    })
    await expect(refusal).rejects.toThrow(UnusablePlanningDirectory)
    await expect(refusal).rejects.toThrow(
      `The planning directory ${file} is a file, not a folder, so point --artifacts-dir at the folder that holds the epics.`,
    )
    expect(recording.steps).toStrictEqual([])
  })

  it('starts a run whose planning directory exists and holds no epic yet', async () => {
    const empty = temporaryDirectory()
    const recording = recordingRuntime([])
    await runFactoryFull({
      argv: [...SCRIPTED_REAL_GITHUB_RUN, '--artifacts-dir', empty],
      runtime: recording.runtime,
    })
    expect(recording.steps).toStrictEqual([
      'launch main.ts',
      'launch vite.js',
      `wait for ${VITE_SERVED_ADDRESS}`,
      'launch mock-agent.ts',
      `list the epics of ${empty}`,
    ])
  })
})
