import { describe, expect, it } from 'vitest'
import { CommittedWork } from './committed-work'

describe('CommittedWork', () => {
  it.each([
    ['clean with a commit', { clean: true, hasCommit: true, status: '' }, true],
    ['clean without a commit', { clean: true, hasCommit: false, status: '' }, false],
    ['full of changes', { clean: false, hasCommit: true, status: ' M a.ts' }, false],
  ])('shows whether the work is finished when the worktree is %s', (_label, facts, finished) => {
    expect(CommittedWork.parse(facts).isFinished()).toBe(finished)
  })

  it('reports finished work', () => {
    expect(CommittedWork.parse({ clean: true, hasCommit: true, status: '' }).report()).toBe(
      'The worktree is clean.\nThe branch has your commit.',
    )
  })

  it('reports the last twenty lines of the changes that are left', () => {
    const status = Array.from({ length: 21 }, (_value, index) => ` M file-${String(index)}`)
    const work = CommittedWork.parse({
      clean: false,
      hasCommit: false,
      status: status.join('\n'),
    })

    expect(work.report()).toBe(
      `The worktree still has changes that are not committed:\n${status.slice(1).join('\n')}\nThe branch has no commit of yours yet.`,
    )
  })
})
