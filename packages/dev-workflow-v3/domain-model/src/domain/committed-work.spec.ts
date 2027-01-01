import { describe, expect, it } from 'vitest'
import { CommittedWork } from './committed-work'

describe('CommittedWork', () => {
  it.each([
    ['clean with a commit', { clean: true, hasCommit: true, status: '' }, true],
    ['clean without a commit', { clean: true, hasCommit: false, status: '' }, false],
    [
      'clean without a commit that anybody claims',
      { clean: true, hasCommit: false, status: '', claimsChange: false },
      true,
    ],
    ['full of changes', { clean: false, hasCommit: true, status: ' M a.ts' }, false],
  ])('shows whether the work is finished when the worktree is %s', (_label, facts, finished) => {
    expect(CommittedWork.parse(facts).isFinished()).toBe(finished)
  })

  it.each([
    ['with a commit', { clean: true, hasCommit: true, status: '' }],
    ['with changes', { clean: false, hasCommit: false, status: ' M a.ts' }],
  ])('points an agent at the work in a worktree %s', (_label, facts) => {
    expect(CommittedWork.parse(facts).reminder()).toStrictEqual([
      expect.stringContaining('Carry on from it and do not start again.'),
      '',
    ])
  })

  it('does not point an agent at an untouched worktree', () => {
    const untouched = CommittedWork.parse({ clean: true, hasCommit: false, status: '' })

    expect(untouched.reminder()).toStrictEqual([])
  })

  it('reports finished work', () => {
    expect(CommittedWork.parse({ clean: true, hasCommit: true, status: '' }).report()).toBe(
      'The worktree is clean.\nThe branch has your commit.',
    )
  })

  it('reports that no commit is needed when nothing changed', () => {
    const work = CommittedWork.parse({
      clean: true,
      hasCommit: false,
      status: '',
      claimsChange: false,
    })

    expect(work.report()).toBe(
      'The worktree is clean.\nThe branch needs no commit, because you changed nothing.',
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
