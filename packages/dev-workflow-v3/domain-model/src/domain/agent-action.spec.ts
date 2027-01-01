import { describe, expect, it } from 'vitest'
import { AgentAction } from './agent-action'

function refusalOfCommand(command: string): string | null {
  return AgentAction.parse({
    kind: 'command',
    command,
    workspacePath: '/shop/.factory/worktrees/issue-1',
    directory: null,
    readOnly: false,
  }).refusal()
}

function refusalOfFileChange(path: string | null): string | null {
  return AgentAction.parse({ kind: 'file-change', path }).refusal()
}

describe('AgentAction', () => {
  it('refuses a command that the rules forbid', () => {
    expect(refusalOfCommand('git push')).toBe(
      'Refused: the workflow pushes the branch and opens the pull request, not you.',
    )
  })

  it('refuses a command that overwrites a protected file', () => {
    expect(refusalOfCommand('echo {} > nx.json')).toContain('is a protected configuration file.')
  })

  it.each(['pnpm nx test cli', 'echo x > a.ts'])('allows the command "%s"', (command) => {
    expect(refusalOfCommand(command)).toBeNull()
  })

  it.each([
    'nx.json',
    'tsconfig.base.json',
    'eslint.config.mjs',
    'packages/orders/vitest.config.mts',
    '/worktree/apps/eclair/vite.config.ts',
  ])('refuses a change to the protected file %s', (path) => {
    expect(refusalOfFileChange(path)).toContain('is a protected configuration file.')
  })

  it.each(['src/order.ts', 'packages/orders/tsconfig.json', 'docs/nx.json.md'])(
    'allows a change to %s',
    (path) => {
      expect(refusalOfFileChange(path)).toBeNull()
    },
  )

  it('refuses a change to a file that it cannot identify', () => {
    expect(refusalOfFileChange(null)).toBe(
      "Refused: the workflow can't tell which file this changes.",
    )
  })

  it('refuses a change to a file with secrets', () => {
    expect(refusalOfFileChange('apps/cli/.env')).toBe('Refused: a .env file may contain secrets.')
  })

  it('refuses to read a file with secrets', () => {
    expect(AgentAction.parse({ kind: 'file-read', path: '.env.local' }).refusal()).toBe(
      'Refused: a .env file may contain secrets.',
    )
  })

  it('allows to read any other file', () => {
    expect(AgentAction.parse({ kind: 'file-read', path: 'nx.json' }).refusal()).toBeNull()
  })
})
