import { describe, expect, it } from 'vitest'
import { ReadPullRequestDiff } from './read-pull-request-diff'

const range = { worktreePath: '/worktrees/issue-455', from: 'aaa111', to: 'bbb222' }

async function readWith(addedLines: number, diff: string) {
  return await new ReadPullRequestDiff(
    async () => ({ diff }),
    async () => [{ path: 'src/order.ts', addedLines, removedLines: 0 }],
  ).execute(range)
}

describe('ReadPullRequestDiff', () => {
  it('returns the diff between the 2 commits', async () => {
    const asked: unknown[] = []
    const command = new ReadPullRequestDiff(
      async (request) => {
        asked.push(request)
        return { diff: 'the diff' }
      },
      async () => [],
    )

    expect([await command.execute(range), asked]).toStrictEqual([
      { change: { kind: 'whole', diff: 'the diff' } },
      [range],
    ])
  })

  it.each([
    ['lines', 1_000_000, 'never read'],
    ['characters', 1, 'x'.repeat(1_000_000)],
  ])('lists the files when the diff has too many %s', async (_what, addedLines, diff) => {
    expect(await readWith(addedLines, diff)).toStrictEqual({
      change: { kind: 'too-long', files: `- src/order.ts (+${String(addedLines)} -0)` },
    })
  })
})
