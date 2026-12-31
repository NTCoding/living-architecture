import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { WORKSPACE_TOOLS } from '@mastra/core/workspace'
import { createWorkspace, guardWorkspace } from './create-workspace'
import type { RefusalOf } from './create-workspace'

const { FILESYSTEM, SANDBOX } = WORKSPACE_TOOLS

const allowsEverything: RefusalOf = () => null
const refusesEverything: RefusalOf = () => 'Refused: not yours.'

function workspaceOver(options: { readonly readOnly: boolean }) {
  const worktree = mkdtempSync(join(tmpdir(), 'factory-workspace-'))
  return createWorkspace(worktree, { ...options, refusalOf: allowsEverything })
}

describe('createWorkspace', () => {
  it('lets a writing agent change files', () => {
    expect(workspaceOver({ readOnly: false }).filesystem?.readOnly).toBe(false)
  })

  it('keeps a reading agent from changing files', () => {
    expect(workspaceOver({ readOnly: true }).filesystem?.readOnly).toBe(true)
  })

  it('puts the guard before every tool call', async () => {
    const refusalOf = vi.fn(refusesEverything)
    const worktree = mkdtempSync(join(tmpdir(), 'factory-workspace-'))
    const hooks = createWorkspace(worktree, { readOnly: false, refusalOf }).getToolsConfig()?.hooks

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

    expect(guardWorkspace(call, allowsEverything)).toBeUndefined()
  })

  it('answers a refused tool call with the reason', () => {
    const call = { toolName: SANDBOX.EXECUTE_COMMAND, input: { command: 'git push' } }

    expect(guardWorkspace(call, refusesEverything)).toStrictEqual({
      proceed: false,
      output: 'Refused: not yours.',
    })
  })

  it('judges the command that a shell call runs', () => {
    const refusalOf = vi.fn(allowsEverything)

    guardWorkspace({ toolName: SANDBOX.EXECUTE_COMMAND, input: { command: 'git push' } }, refusalOf)

    expect(refusalOf).toHaveBeenCalledWith({ kind: 'command', command: 'git push' })
  })

  it.each([
    FILESYSTEM.WRITE_FILE,
    FILESYSTEM.EDIT_FILE,
    FILESYSTEM.AST_EDIT,
    FILESYSTEM.DELETE,
    FILESYSTEM.MKDIR,
  ])('judges the path that %s changes', (toolName) => {
    const refusalOf = vi.fn(allowsEverything)

    guardWorkspace({ toolName, input: { path: 'nx.json' } }, refusalOf)

    expect(refusalOf).toHaveBeenCalledWith({ kind: 'file-change', path: 'nx.json' })
  })

  it('judges a change without a path as a change to an unknown file', () => {
    const refusalOf = vi.fn(allowsEverything)

    guardWorkspace({ toolName: FILESYSTEM.WRITE_FILE, input: {} }, refusalOf)

    expect(refusalOf).toHaveBeenCalledWith({ kind: 'file-change', path: null })
  })

  it.each([FILESYSTEM.READ_FILE, SANDBOX.GET_PROCESS_OUTPUT])(
    'leaves %s alone because it changes nothing',
    (toolName) => {
      expect(
        guardWorkspace({ toolName, input: { path: 'nx.json' } }, refusesEverything),
      ).toBeUndefined()
    },
  )

  it('leaves a shell call without a command to the tool', () => {
    const call = { toolName: SANDBOX.EXECUTE_COMMAND, input: {} }

    expect(guardWorkspace(call, refusesEverything)).toBeUndefined()
  })
})
