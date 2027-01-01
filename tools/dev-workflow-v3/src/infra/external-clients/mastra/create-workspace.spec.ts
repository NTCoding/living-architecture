import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { LocalSandbox, WORKSPACE_TOOLS } from '@mastra/core/workspace'
import { createWorkspace, guardWorkspace } from './create-workspace'
import type { RefusalOf, WorkspaceAccess } from './create-workspace'

const { FILESYSTEM, SANDBOX } = WORKSPACE_TOOLS

const allowsEverything: RefusalOf = () => null
const refusesEverything: RefusalOf = () => 'Refused: not yours.'
const request = { workspacePath: '/worktree', readOnly: false }

function workspaceWith(access: WorkspaceAccess, refusalOf = allowsEverything) {
  const workspacePath = mkdtempSync(join(tmpdir(), 'factory-workspace-'))
  const createSandbox = vi.fn(
    () => new LocalSandbox({ workingDirectory: workspacePath, isolation: 'none' }),
  )
  return {
    workspacePath,
    createSandbox,
    workspace: createWorkspace(workspacePath, access, { refusalOf, createSandbox }),
  }
}

describe('createWorkspace', () => {
  it('lets a writing agent change files', () => {
    expect(workspaceWith('write').workspace.filesystem?.readOnly).toBe(false)
  })

  it.each(['read', 'read-without-shell'] as const)(
    'keeps an agent with the access "%s" from changing files',
    (access) => {
      expect(workspaceWith(access).workspace.filesystem?.readOnly).toBe(true)
    },
  )

  it('gives a reading agent a shell that only reads', () => {
    const { workspacePath, createSandbox } = workspaceWith('read')

    expect(createSandbox).toHaveBeenCalledWith({ workspacePath, readOnly: true })
  })

  it('gives an agent without a shell no sandbox', () => {
    expect(workspaceWith('read-without-shell').workspace.sandbox).toBeUndefined()
  })

  it('puts the guard before every tool call', async () => {
    const hooks = workspaceWith('write', refusesEverything).workspace.getToolsConfig()?.hooks

    const decision = await hooks?.beforeToolCall?.({
      toolName: SANDBOX.EXECUTE_COMMAND,
      workspaceToolName: SANDBOX.EXECUTE_COMMAND,
      input: { command: 'git push' },
      context: {},
    })

    expect(decision).toStrictEqual({ proceed: false, output: 'Refused: not yours.' })
  })
})

describe('guardWorkspace', () => {
  it('lets a tool call through when nothing refuses it', () => {
    const call = { toolName: SANDBOX.EXECUTE_COMMAND, input: { command: 'pnpm verify' } }

    expect(guardWorkspace(call, request, allowsEverything)).toBeUndefined()
  })

  it('answers a refused tool call with the reason', () => {
    const call = { toolName: SANDBOX.EXECUTE_COMMAND, input: { command: 'git push' } }

    expect(guardWorkspace(call, request, refusesEverything)).toStrictEqual({
      proceed: false,
      output: 'Refused: not yours.',
    })
  })

  it.each([
    [{ command: 'ls' }, null],
    [{ command: 'ls', cwd: null }, null],
    [{ command: 'ls', cwd: 'src' }, 'src'],
  ])('judges the command and the folder of the shell call %j', (input, directory) => {
    const refusalOf = vi.fn(allowsEverything)

    guardWorkspace({ toolName: SANDBOX.EXECUTE_COMMAND, input }, request, refusalOf)

    expect(refusalOf).toHaveBeenCalledWith({
      kind: 'command',
      command: 'ls',
      directory,
      ...request,
    })
  })

  it.each([
    FILESYSTEM.WRITE_FILE,
    FILESYSTEM.EDIT_FILE,
    FILESYSTEM.AST_EDIT,
    FILESYSTEM.DELETE,
    FILESYSTEM.MKDIR,
  ])('judges the path that %s changes', (toolName) => {
    const refusalOf = vi.fn(allowsEverything)

    guardWorkspace({ toolName, input: { path: 'nx.json' } }, request, refusalOf)

    expect(refusalOf).toHaveBeenCalledWith({ kind: 'file-change', path: 'nx.json' })
  })

  it('judges a change without a path as a change to an unknown file', () => {
    const refusalOf = vi.fn(allowsEverything)

    guardWorkspace({ toolName: FILESYSTEM.WRITE_FILE, input: {} }, request, refusalOf)

    expect(refusalOf).toHaveBeenCalledWith({ kind: 'file-change', path: null })
  })

  it('judges the path that a tool reads', () => {
    const refusalOf = vi.fn(allowsEverything)

    guardWorkspace({ toolName: FILESYSTEM.READ_FILE, input: { path: '.env' } }, request, refusalOf)

    expect(refusalOf).toHaveBeenCalledWith({ kind: 'file-read', path: '.env' })
  })

  it('leaves a tool without a path alone', () => {
    const call = { toolName: SANDBOX.GET_PROCESS_OUTPUT, input: { pid: 7 } }

    expect(guardWorkspace(call, request, refusesEverything)).toBeUndefined()
  })

  it('leaves a shell call without a command to the tool', () => {
    const call = { toolName: SANDBOX.EXECUTE_COMMAND, input: {} }

    expect(guardWorkspace(call, request, refusesEverything)).toBeUndefined()
  })
})
