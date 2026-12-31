import { describe, expect, it } from 'vitest'
import { AgentAction } from './agent-action'

function refusalOfCommand(command: string): string | null {
  return AgentAction.parse({ kind: 'command', command }).refusal()
}

function refusalOfFileChange(path: string | null): string | null {
  return AgentAction.parse({ kind: 'file-change', path }).refusal()
}

describe('AgentAction', () => {
  it.each(['--no-verify', '--force', '--hard'])('refuses a command with the flag %s', (flag) => {
    expect(refusalOfCommand(`git commit ${flag} -m "x"`)).toBe(
      `Refused: the flag ${flag} is forbidden.`,
    )
  })

  it.each([
    'git push origin issue-564',
    'git   push',
    'pnpm nx build && git push',
    'echo done;git push',
    'gh pr create --title "issue 564"',
    'gh api repos/x/y/issues/1/comments',
  ])('refuses %s because the workflow does it', (command) => {
    expect(refusalOfCommand(command)).toBe(
      'Refused: the workflow pushes the branch and opens the pull request, not you.',
    )
  })

  it.each([
    'pnpm nx role-check riviere-extract-ts-domain-model 2>&1 | tail -25',
    'pnpm lint:md | tail -25',
    'pnpm tsx packages/riviere-role-enforcement/role-enforcement-bin.ts | grep error',
  ])('refuses the piped check %s', (command) => {
    expect(refusalOfCommand(command)).toContain('Refused: never run checks through')
  })

  it.each([
    'pnpm nx test dev-workflow-v3',
    'rg -n test . | head',
    'git log --oneline',
    'git commit -m "feat: add the pusher"',
    '',
  ])('allows the command "%s"', (command) => {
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
})
