import { createHash, randomUUID } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { LocalSandbox } from '@mastra/core/workspace'
import type { LocalSandboxOptions } from '@mastra/core/workspace'
import { seatbeltProfile } from './seatbelt-profile'

/** @riviere-role external-client-model */
export interface SandboxRequest {
  readonly workspacePath: string
  readonly readOnly: boolean
}

/** @riviere-role external-client-model */
export interface SandboxHost {
  /** What the operating system offers to keep a process inside a folder. */
  readonly isolation: 'seatbelt' | 'bwrap' | 'none'
  readonly home: string
  readonly temporaryDirectory: string
  /** The folder of the installed Node.js, which also has its package managers. */
  readonly nodeDirectory: string
  readonly profilesDirectory: string
  readonly environment: Readonly<Record<string, string | undefined>>
}

const PASSED_VARIABLES = ['USER', 'LOGNAME', 'LANG', 'LC_ALL', 'TERM', 'SHELL']

/** Packing the repository would write to files that belong to every worktree. */
const GIT_WITHOUT_PACKING = {
  GIT_CONFIG_COUNT: '2',
  GIT_CONFIG_KEY_0: 'gc.auto',
  GIT_CONFIG_VALUE_0: '0',
  GIT_CONFIG_KEY_1: 'maintenance.auto',
  GIT_CONFIG_VALUE_1: 'false',
}

/** Where the package manager of an agent writes when the agent adds a dependency. */
const PACKAGE_STORES = [
  'Library/pnpm',
  'Library/Caches/pnpm',
  '.local/share/pnpm',
  '.local/state/pnpm',
  '.cache/pnpm',
]

/** What git, the GitHub CLI and Corepack read from the home folder. */
const TOOL_SETTINGS = ['.gitconfig', '.config/git', '.config/gh', '.cache/node']

/**
 * The shell of an agent. The operating system keeps the agent from writing outside its worktree,
 * and from writing at all when it may only read.
 *
 * @riviere-role external-client-service
 */
export function createSandbox(host: SandboxHost, request: SandboxRequest): LocalSandbox {
  return new LocalSandbox(sandboxOptionsOf(host, request))
}

/**
 * What this computer offers, or none when nothing is installed.
 *
 * @riviere-role external-client-service
 */
export function availableIsolation(): SandboxHost['isolation'] {
  const detected = LocalSandbox.detectIsolation()
  return detected.available ? detected.backend : 'none'
}

/** @riviere-role external-client-service */
export function sandboxOptionsOf(host: SandboxHost, request: SandboxRequest): LocalSandboxOptions {
  const options = {
    workingDirectory: request.workspacePath,
    isolation: host.isolation,
    env: environmentOf(host, request),
  }
  switch (host.isolation) {
    case 'none':
      return options
    case 'seatbelt':
      return {
        ...options,
        nativeSandbox: { seatbeltProfilePath: profileFileOf(host, request) },
      }
    case 'bwrap':
      return { ...options, nativeSandbox: bubblewrapOf(host, request) }
  }
}

function environmentOf(host: SandboxHost, request: SandboxRequest): Record<string, string> {
  const passed = PASSED_VARIABLES.flatMap((name) => {
    const value = host.environment[name]
    return value === undefined ? [] : [[name, value] as const]
  })
  return {
    ...Object.fromEntries(passed),
    HOME: host.home,
    ...(host.isolation === 'bwrap' ? {} : { TMPDIR: host.temporaryDirectory }),
    ...ownNxFolders(request.workspacePath),
    ...GIT_WITHOUT_PACKING,
  }
}

/** Without these, Nx in a worktree uses the cache of the person's own checkout. */
function ownNxFolders(workspacePath: string): Record<string, string> {
  return {
    NX_CACHE_DIRECTORY: join(workspacePath, '.nx/cache'),
    NX_WORKSPACE_DATA_DIRECTORY: join(workspacePath, '.nx/workspace-data'),
  }
}

type Repository = {
  readonly gitDirectory: string
  readonly commonDirectory: string
  /** The checked out branch, or null when none is. */
  readonly branch: string | null
}

/** The repository that a worktree belongs to, or null when the folder is no worktree. */
function repositoryOf(workspacePath: string): Repository | null {
  const link = join(workspacePath, '.git')
  if (!existsSync(link)) return null
  const gitDirectory = resolve(workspacePath, textOf(link).replace('gitdir: ', ''))
  return {
    gitDirectory,
    commonDirectory: resolve(gitDirectory, textOf(join(gitDirectory, 'commondir'))),
    branch: /^ref: (.+)$/.exec(textOf(join(gitDirectory, 'HEAD')))?.[1] ?? null,
  }
}

function textOf(path: string): string {
  return readFileSync(path, 'utf8').trim()
}

function profileFileOf(host: SandboxHost, request: SandboxRequest): string {
  const workspacePath = realpathSync(request.workspacePath)
  const repository = repositoryOf(workspacePath)
  const profile = seatbeltProfile({
    writableFolders: [
      realpathSync(host.temporaryDirectory),
      '/private/tmp',
      ...(request.readOnly ? [] : PACKAGE_STORES.map((store) => join(host.home, store))),
    ],
    protectedFolders: [
      workspacePath,
      ...(repository === null ? [] : [dirname(repository.commonDirectory)]),
    ],
    writableInProtected: request.readOnly
      ? { folders: [], files: [] }
      : {
          folders: [
            workspacePath,
            ...(repository === null
              ? []
              : [repository.gitDirectory, join(repository.commonDirectory, 'objects')]),
          ],
          files: repository === null ? [] : referenceFilesOf(repository),
        },
  })
  return writtenOnce(host.profilesDirectory, profile)
}

/**
 * The stash is for lint-staged, which backs up the staged files in it. Git locks the packed
 * references before it removes that backup.
 */
function referenceFilesOf(repository: Repository): readonly string[] {
  const references = ['refs/stash', ...(repository.branch === null ? [] : [repository.branch])]
  return [
    ...references
      .flatMap((reference) => [reference, `logs/${reference}`])
      .flatMap((file) => [file, `${file}.lock`]),
    'packed-refs.lock',
  ].map((file) => join(repository.commonDirectory, file))
}

/** Several agents read the same profile at the same time, so nobody may see half of it. */
function writtenOnce(directory: string, profile: string): string {
  const name = createHash('sha256').update(profile).digest('hex').slice(0, 16)
  const path = join(directory, `${name}.sb`)
  if (existsSync(path)) return path
  mkdirSync(directory, { recursive: true })
  const unfinished = join(directory, `${name}-${randomUUID()}.tmp`)
  writeFileSync(unfinished, profile)
  renameSync(unfinished, path)
  return path
}

/** Bubblewrap only shows what this lists, so an agent can't even read the person's checkout. */
function bubblewrapOf(
  host: SandboxHost,
  request: SandboxRequest,
): NonNullable<LocalSandboxOptions['nativeSandbox']> {
  const repository = repositoryOf(request.workspacePath)
  const inHome = (paths: readonly string[]) =>
    paths.map((path) => join(host.home, path)).filter((path) => existsSync(path))
  return {
    allowNetwork: true,
    readOnly: request.readOnly,
    readOnlyPaths: [
      host.nodeDirectory,
      ...inHome(TOOL_SETTINGS),
      ...(request.readOnly ? inHome(PACKAGE_STORES) : []),
      ...(repository === null ? [] : [repository.commonDirectory]),
    ],
    readWritePaths: request.readOnly
      ? []
      : [
          ...inHome(PACKAGE_STORES),
          ...(repository === null
            ? []
            : [
                repository.gitDirectory,
                ...['objects', 'refs', 'logs'].map((folder) =>
                  join(repository.commonDirectory, folder),
                ),
              ]),
        ],
  }
}
