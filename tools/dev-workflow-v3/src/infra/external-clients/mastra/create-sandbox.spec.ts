import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { LocalSandbox } from '@mastra/core/workspace'
import { describe, expect, it, vi } from 'vitest'
import { availableIsolation, createSandbox, sandboxOptionsOf } from './create-sandbox'
import type { SandboxHost } from './create-sandbox'

function hostWith(isolation: SandboxHost['isolation']): SandboxHost {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'factory-sandbox-')))
  const home = join(folder, 'home')
  mkdirSync(join(home, '.config/gh'), { recursive: true })
  mkdirSync(join(home, '.local/share/pnpm'), { recursive: true })
  mkdirSync(join(folder, 'temporary'))
  return {
    isolation,
    home,
    temporaryDirectory: join(folder, 'temporary'),
    nodeDirectory: '/node',
    profilesDirectory: join(folder, 'profiles'),
    environment: { USER: 'ada', OPENAI_API_KEY: 'secret' },
  }
}

/** A worktree as git makes it, with the given text in its HEAD. */
function worktreeAt(head: string) {
  const repository = realpathSync(mkdtempSync(join(tmpdir(), 'factory-repository-')))
  const worktree = join(repository, '.factory/worktrees/issue-1')
  const gitDirectory = join(repository, '.git/worktrees/issue-1')
  mkdirSync(worktree, { recursive: true })
  mkdirSync(gitDirectory, { recursive: true })
  writeFileSync(join(worktree, '.git'), `gitdir: ${gitDirectory}\n`)
  writeFileSync(join(gitDirectory, 'commondir'), '../..\n')
  writeFileSync(join(gitDirectory, 'HEAD'), `${head}\n`)
  return { repository, worktree, gitDirectory }
}

function profileOf(host: SandboxHost, workspacePath: string, readOnly: boolean): string {
  const options = sandboxOptionsOf(host, { workspacePath, readOnly })
  return readFileSync(String(options.nativeSandbox?.seatbeltProfilePath), 'utf8')
}

describe('createSandbox', () => {
  it('works in the workspace', () => {
    const { worktree } = worktreeAt('ref: refs/heads/issue-1-x')

    const sandbox = createSandbox(hostWith('none'), { workspacePath: worktree, readOnly: true })

    expect(sandbox.workingDirectory).toBe(worktree)
  })
})

describe('availableIsolation', () => {
  it('is what the computer offers', () => {
    vi.spyOn(LocalSandbox, 'detectIsolation').mockReturnValue({
      backend: 'bwrap',
      available: true,
      message: '',
    })

    expect(availableIsolation()).toBe('bwrap')
  })

  it('is none when the program is not installed', () => {
    vi.spyOn(LocalSandbox, 'detectIsolation').mockReturnValue({
      backend: 'bwrap',
      available: false,
      message: '',
    })

    expect(availableIsolation()).toBe('none')
  })
})

describe('sandboxOptionsOf', () => {
  it('gives the agent no secrets from the environment', () => {
    const { worktree } = worktreeAt('ref: refs/heads/issue-1-x')

    const { env } = sandboxOptionsOf(hostWith('none'), { workspacePath: worktree, readOnly: true })

    expect(Object.keys(env ?? {})).toStrictEqual([
      'USER',
      'HOME',
      'TMPDIR',
      'NX_CACHE_DIRECTORY',
      'NX_WORKSPACE_DATA_DIRECTORY',
      'GIT_CONFIG_COUNT',
      'GIT_CONFIG_KEY_0',
      'GIT_CONFIG_VALUE_0',
      'GIT_CONFIG_KEY_1',
      'GIT_CONFIG_VALUE_1',
    ])
  })

  it('gives every worktree its own cache of Nx', () => {
    const { worktree } = worktreeAt('ref: refs/heads/issue-1-x')

    const { env } = sandboxOptionsOf(hostWith('none'), { workspacePath: worktree, readOnly: false })

    expect(env?.['NX_WORKSPACE_DATA_DIRECTORY']).toBe(`${worktree}/.nx/workspace-data`)
  })
})

describe('the seatbelt sandbox', () => {
  it('protects the checkout of the person and the worktree from a reading agent', () => {
    const { repository, worktree } = worktreeAt('ref: refs/heads/issue-1-x')

    const profile = profileOf(hostWith('seatbelt'), worktree, true)

    expect(profile).toMatch(
      new RegExp(
        String.raw`\(deny file-write\* \(subpath "${worktree}"\) \(subpath "${repository}"\)\)\n\(deny file-read-data`,
      ),
    )
  })

  it('lets a writing agent change its worktree and add commits', () => {
    const { repository, worktree, gitDirectory } = worktreeAt('ref: refs/heads/issue-1-x')

    expect(profileOf(hostWith('seatbelt'), worktree, false)).toContain(
      `(allow file-write* (subpath "${worktree}") (subpath "${gitDirectory}") (subpath "${repository}/.git/objects"))`,
    )
  })

  it('lets a writing agent move no other branch than its own', () => {
    const { repository, worktree } = worktreeAt('ref: refs/heads/issue-1-x')

    const files = [
      ...profileOf(hostWith('seatbelt'), worktree, false).matchAll(/\(literal "([^"]+)"\)/g),
    ].map(([, file = 'no file']) => file.replace(`${repository}/.git/`, ''))

    expect(files.filter((file) => !file.endsWith('.lock'))).toStrictEqual([
      'refs/stash',
      'logs/refs/stash',
      'refs/heads/issue-1-x',
      'logs/refs/heads/issue-1-x',
    ])
  })

  it('needs no branch', () => {
    const { worktree } = worktreeAt('4b825dc642cb6eb9a060e54bf8d69288fbee4904')

    expect(profileOf(hostWith('seatbelt'), worktree, false)).not.toContain('refs/heads')
  })

  it.each([true, false])('needs no repository when readOnly is %s', (readOnly) => {
    const folder = realpathSync(mkdtempSync(join(tmpdir(), 'factory-folder-')))

    expect(profileOf(hostWith('seatbelt'), folder, readOnly)).toContain(
      `(deny file-write* (subpath "${folder}"))`,
    )
  })

  it('writes the same profile once', () => {
    const { worktree } = worktreeAt('ref: refs/heads/issue-1-x')
    const host = hostWith('seatbelt')

    profileOf(host, worktree, true)
    profileOf(host, worktree, true)

    expect(readdirSync(host.profilesDirectory)).toHaveLength(1)
  })
})

describe('the bubblewrap sandbox', () => {
  it('shows a reading agent the repository without letting it write', () => {
    const { repository, worktree } = worktreeAt('ref: refs/heads/issue-1-x')
    const host = hostWith('bwrap')

    const { nativeSandbox } = sandboxOptionsOf(host, { workspacePath: worktree, readOnly: true })

    expect(nativeSandbox).toStrictEqual({
      allowNetwork: true,
      readOnly: true,
      readOnlyPaths: [
        '/node',
        `${host.home}/.config/gh`,
        `${host.home}/.local/share/pnpm`,
        `${repository}/.git`,
      ],
      readWritePaths: [],
    })
  })

  it('lets a writing agent add commits', () => {
    const { repository, worktree, gitDirectory } = worktreeAt('ref: refs/heads/issue-1-x')
    const host = hostWith('bwrap')

    const { nativeSandbox } = sandboxOptionsOf(host, { workspacePath: worktree, readOnly: false })

    expect(nativeSandbox?.readWritePaths).toStrictEqual([
      `${host.home}/.local/share/pnpm`,
      gitDirectory,
      `${repository}/.git/objects`,
      `${repository}/.git/refs`,
      `${repository}/.git/logs`,
    ])
  })

  it.each([true, false])('needs no repository when readOnly is %s', (readOnly) => {
    const folder = mkdtempSync(join(tmpdir(), 'factory-folder-'))

    const { nativeSandbox } = sandboxOptionsOf(hostWith('bwrap'), {
      workspacePath: folder,
      readOnly,
    })

    expect(nativeSandbox?.readOnly).toBe(readOnly)
  })
})
