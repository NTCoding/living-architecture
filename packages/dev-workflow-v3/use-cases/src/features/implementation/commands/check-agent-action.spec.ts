import { describe, expect, it } from 'vitest'
import { CheckAgentAction } from './check-agent-action'

describe('CheckAgentAction', () => {
  it('allows a command that the agent may run', () => {
    expect(
      new CheckAgentAction().execute({
        kind: 'command',
        command: 'git status',
        workspacePath: '/shop',
        directory: null,
        readOnly: true,
      }),
    ).toStrictEqual({ refusal: null })
  })

  it('refuses a change to a protected file', () => {
    expect(
      new CheckAgentAction().execute({ kind: 'file-change', path: 'nx.json' }).refusal,
    ).toContain('nx.json')
  })
})
