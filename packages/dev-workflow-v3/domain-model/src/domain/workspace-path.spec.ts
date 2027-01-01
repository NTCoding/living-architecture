import { describe, expect, it } from 'vitest'
import { WorkspacePath } from './workspace-path'

const WORKSPACE = '/home/ada/shop/.factory/worktrees/issue-1'

function pathOf(text: string): WorkspacePath {
  return WorkspacePath.from(WORKSPACE).join(text)
}

describe('WorkspacePath', () => {
  it.each([
    ['src/order.ts', `${WORKSPACE}/src/order.ts`],
    ['./src//a/../order.ts', `${WORKSPACE}/src/order.ts`],
    ['/opt/x', '/opt/x'],
    ['../../../../../../../../x', '/x'],
  ])('resolves %s', (text, value) => {
    expect(pathOf(text).value()).toBe(value)
  })

  it.each([
    '../issue-2/a.ts',
    '../../../src/order.ts',
    '/home/ada/shop/src/order.ts',
    '/home/ada/shop/.factory/worktrees/issue-12',
    '~/.ssh/id_rsa',
    '$HOME/.ssh',
    '${HOME}',
  ])('knows that %s is outside the workspace', (text) => {
    expect(pathOf(text).isOutsideTheWorkspace()).toBe(true)
  })

  it.each(['.', 'src/order.ts', `${WORKSPACE}/src`, '/opt/x', '/api/orders', 'main..HEAD'])(
    'knows that %s is not a file of a person',
    (text) => {
      expect(pathOf(text).isOutsideTheWorkspace()).toBe(false)
    },
  )

  it.each(['.env', 'apps/cli/.env.local', 'HEAD:.env', './.env'])(
    'knows that %s has secrets',
    (text) => {
      expect(pathOf(text).isSecret()).toBe(true)
    },
  )

  it.each(['src/env.ts', '.environment', 'process.env'])('knows that %s has no secrets', (text) => {
    expect(pathOf(text).isSecret()).toBe(false)
  })
})
