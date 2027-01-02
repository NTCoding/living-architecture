import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { clonedRepository, commitFile, runCommand } from './__fixtures__/git-test-fixtures'
import { readGitWorktreeState } from './worktree-state'

describe('readGitWorktreeState', () => {
  it('stays the same while nothing changes', async () => {
    const { checkout } = await clonedRepository()

    expect(await readGitWorktreeState(runCommand, checkout)).toBe(
      await readGitWorktreeState(runCommand, checkout),
    )
  })

  it('changes with a new commit', async () => {
    const { checkout } = await clonedRepository()
    const before = await readGitWorktreeState(runCommand, checkout)

    await commitFile(checkout, 'new.ts')

    expect(await readGitWorktreeState(runCommand, checkout)).not.toBe(before)
  })

  it('changes with a new file', async () => {
    const { checkout } = await clonedRepository()
    const before = await readGitWorktreeState(runCommand, checkout)

    writeFileSync(join(checkout, 'new.ts'), 'new')

    expect(await readGitWorktreeState(runCommand, checkout)).not.toBe(before)
  })

  it('changes with more changes to a changed file', async () => {
    const { checkout } = await clonedRepository()
    await commitFile(checkout, 'order.ts')
    writeFileSync(join(checkout, 'order.ts'), 'first')
    const before = await readGitWorktreeState(runCommand, checkout)

    writeFileSync(join(checkout, 'order.ts'), 'second')

    expect(await readGitWorktreeState(runCommand, checkout)).not.toBe(before)
  })
})
