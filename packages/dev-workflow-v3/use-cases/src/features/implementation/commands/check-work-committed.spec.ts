import { describe, expect, it } from 'vitest'
import { CheckWorkCommitted } from './check-work-committed'
import { committedWork } from './__fixtures__/agent-test-fixtures'

const request = { worktreePath: '/worktrees/issue-500', from: '4d83240f6' }

describe('CheckWorkCommitted', () => {
  it('returns what the worktree shows', async () => {
    expect(await new CheckWorkCommitted(async () => committedWork).execute(request)).toStrictEqual(
      committedWork,
    )
  })

  it('looks at the work since the given commit', async () => {
    const asked: unknown[] = []

    await new CheckWorkCommitted(async (looked) => {
      asked.push(looked)
      return committedWork
    }).execute(request)

    expect(asked).toStrictEqual([request])
  })
})
