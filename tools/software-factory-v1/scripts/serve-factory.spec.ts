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
    seedSandbox: async (sandboxDirectory: string) => steps.push(`seed ${sandboxDirectory}`),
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

const UNUSABLE_PLANNING_DIRECTORIES = [
  {
    fault: 'missing',
    directory: () => path.join(temporaryDirectory(), 'no-such-planning-directory'),
  },
  {
    fault: 'not a directory',
    directory: () => {
      const file = path.join(temporaryDirectory(), 'planning.md')
      writeFileSync(file, '')
      return file
    },
  },
] as const

function neverAnswers(address: string): Promise<void> {
  return Promise.reject(new UnansweredWebApp(address, 2))
}

describe('announcementOf', () => {
  it('returns the lines of a sandbox run with pi', () => {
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

  it('returns the lines of a live run', () => {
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

  it('returns the lines with the BFF address when the run serves the released bundle', () => {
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

  it('returns the lines of a run with pi, the real PRDs and GitHub issues', () => {
    expect(announcementOf(planOf(SCRIPTED_REAL_GITHUB_RUN), [])).toStrictEqual([
      `The factory is up at ${VITE_SERVED_ADDRESS}.`,
      'Agent: pi, started by this run for testing.',
      `Data: ${LIVE_ARTIFACTS_DIRECTORY}, the real PRDs`,
      'Issues: GitHub, in this repository',
      'No epic yet: create one in the app.',
      'Stop it with Ctrl-C.',
    ])
  })

  it('states the JSON issues file inside the named sandbox', () => {
    const sandboxDirectory = temporaryDirectory()
    const plan = planOf([...SCRIPTED_REAL_JSON_RUN, '--sandbox', sandboxDirectory])
    expect(announcementOf(plan, [])[3]).toBe(
      `Issues: JSON in ${sandboxPathsIn(sandboxDirectory).issuesFilePath}`,
    )
  })

  it('states the address of the first epic when software-factory-ux does not exist', () => {
    const lines = announcementOf(planOf(['--live']), [
      'eclair-filters',
      'pr-architecture-diff-summaries',
    ])

    expect(lines[5]).toBe(`Epic to open: ${VITE_SERVED_ADDRESS}epics/eclair-filters`)
  })

  it('states that there is no epic yet when there is none', () => {
    expect(announcementOf(planOf(['--live']), [])[5]).toBe('No epic yet: create one in the app.')
  })
})

describe('epicDirectoriesIn', () => {
  it('returns the epic directories in alphabetical order without the files', () => {
    const artifactsDirectory = temporaryDirectory()
    mkdirSync(path.join(artifactsDirectory, 'zulu-epic'))
    mkdirSync(path.join(artifactsDirectory, 'alpha-epic'))
    writeFileSync(path.join(artifactsDirectory, '.gitkeep'), '')
    expect(epicDirectoriesIn(artifactsDirectory)).toStrictEqual(['alpha-epic', 'zulu-epic'])
  })

  it('leaves out the folders that hold the old one-file plans', () => {
    const artifactsDirectory = temporaryDirectory()
    mkdirSync(path.join(artifactsDirectory, 'active'))
    mkdirSync(path.join(artifactsDirectory, 'archived'))
    mkdirSync(path.join(artifactsDirectory, 'phase-14'))
    expect(epicDirectoriesIn(artifactsDirectory)).toStrictEqual(['phase-14'])
  })
})

describe('runFactoryFull', () => {
  it('seeds the sandbox before it starts the BFF, the web app and the agent', async () => {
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

  it('does not build the web app when the run serves the sources', async () => {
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

  it('builds the web app before it starts the BFF when the run serves the released bundle', async () => {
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

  it('starts no agent for a --live run', async () => {
    const recording = recordingRuntime([])
    await runFactoryFull({ argv: ['--live', '--port', '4952'], runtime: recording.runtime })
    expect(recording.launched.map((command) => command.entrypoint)).toStrictEqual([
      BFF_ENTRYPOINT,
      VITE_ENTRYPOINT,
    ])
  })

  it('prints the announcement of the run', async () => {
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

  it('stops the agent, the web app and the BFF in that order on an interrupt', async () => {
    const recording = recordingRuntime(['software-factory-ux'])
    await runFactoryFull({ argv: SCRIPTED_SANDBOX_JSON_RUN, runtime: recording.runtime })
    recording.interruptions[0]?.()
    expect(recording.stopped).toStrictEqual(['mock-agent.ts', 'vite.js', 'main.ts'])
  })

  it('stops only the BFF on an interrupt of a --live --release run', async () => {
    const recording = recordingRuntime(['software-factory-ux'])
    await runFactoryFull({ argv: ['--live', '--release'], runtime: recording.runtime })
    recording.interruptions[0]?.()
    expect(recording.stopped).toStrictEqual(['main.ts'])
  })

  it('stops the agent, the web app and the BFF when the BFF stops', async () => {
    const recording = recordingRuntime(['software-factory-ux'])
    await runFactoryFull({ argv: SCRIPTED_SANDBOX_JSON_RUN, runtime: recording.runtime })
    recording.stopListeners[0]?.(1)
    expect(recording.stopped).toStrictEqual(['mock-agent.ts', 'vite.js', 'main.ts'])
  })

  it('finishes with the exit code of the BFF that stopped', async () => {
    const recording = recordingRuntime(['software-factory-ux'])
    await runFactoryFull({ argv: SCRIPTED_SANDBOX_JSON_RUN, runtime: recording.runtime })
    recording.stopListeners[0]?.(1)
    expect(recording.exitCodes).toStrictEqual([1])
  })

  it('throws UnansweredWebApp when the page never answers', async () => {
    const recording = recordingRuntime([])
    await expect(
      runFactoryFull({
        argv: SCRIPTED_SANDBOX_JSON_RUN,
        runtime: { ...recording.runtime, waitUntilWebAppAnswers: neverAnswers },
      }),
    ).rejects.toThrow(new UnansweredWebApp(VITE_SERVED_ADDRESS, 2))
  })

  it('stops the web app and the BFF when the page never answers', async () => {
    const recording = recordingRuntime([])
    await expect(
      runFactoryFull({
        argv: SCRIPTED_SANDBOX_JSON_RUN,
        runtime: { ...recording.runtime, waitUntilWebAppAnswers: neverAnswers },
      }),
    ).rejects.toThrow(UnansweredWebApp)
    expect(recording.stopped).toStrictEqual(['vite.js', 'main.ts'])
  })

  it('throws MissingRunShape for a run without switches', async () => {
    const recording = recordingRuntime([])
    await expect(runFactoryFull({ argv: [], runtime: recording.runtime })).rejects.toThrow(
      new MissingRunShape(),
    )
  })

  it('starts nothing for a run without switches', async () => {
    const recording = recordingRuntime([])
    await expect(runFactoryFull({ argv: [], runtime: recording.runtime })).rejects.toThrow(
      MissingRunShape,
    )
    expect(recording.steps).toStrictEqual([])
  })

  it.each(UNUSABLE_PLANNING_DIRECTORIES)(
    'throws UnusablePlanningDirectory when the planning directory is $fault',
    async ({ fault, directory }) => {
      const planningDirectory = directory()
      await expect(
        runFactoryFull({
          argv: [...SCRIPTED_REAL_GITHUB_RUN, '--artifacts-dir', planningDirectory],
          runtime: recordingRuntime([]).runtime,
        }),
      ).rejects.toThrow(new UnusablePlanningDirectory(planningDirectory, fault))
    },
  )

  it.each(UNUSABLE_PLANNING_DIRECTORIES)(
    'starts nothing when the planning directory is $fault',
    async ({ directory }) => {
      const recording = recordingRuntime([])
      await expect(
        runFactoryFull({
          argv: [...SCRIPTED_REAL_GITHUB_RUN, '--artifacts-dir', directory()],
          runtime: recording.runtime,
        }),
      ).rejects.toThrow(UnusablePlanningDirectory)
      expect(recording.steps).toStrictEqual([])
    },
  )

  it('starts a run whose planning directory has no epic yet', async () => {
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
