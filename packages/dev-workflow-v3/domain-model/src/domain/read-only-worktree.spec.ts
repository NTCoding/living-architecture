import { describe, expect, it } from 'vitest'
import { ReadOnlyWorktree } from './read-only-worktree'

const worktree = ReadOnlyWorktree.from('/worktrees/issue-455', 'clean')

describe('ReadOnlyWorktree', () => {
  it.each([
    ['clean', true],
    ['a new file', false],
  ])('knows whether the state "%s" is the same', (state, same) => {
    expect(worktree.isUnchanged(state)).toBe(same)
  })

  it('accepts the state that the agent found', () => {
    expect(() => worktree.requireUnchanged('clean', 'planner')).not.toThrow()
  })

  it('refuses another state', () => {
    expect(() => worktree.requireUnchanged('a new file', 'planner')).toThrow(
      'The planner may only read, but the worktree /worktrees/issue-455 changed while it worked. Look at the changes and undo them.',
    )
  })
})
