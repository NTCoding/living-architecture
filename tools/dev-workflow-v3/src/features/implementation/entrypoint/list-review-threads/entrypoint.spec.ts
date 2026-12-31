import { describe, expect, it, vi } from 'vitest'
import { OpenReviewThreads } from '@living-architecture/dev-workflow-v3-use-cases/queries/open-review-threads'
import { createListReviewThreadsCommand } from './entrypoint'
import { formatReviewThreads } from './format-review-threads'

const pullRequest = { number: 12, url: 'https://github.test/pull/12' }

function thread(id: string, file: string | null, line: number | null) {
  return {
    id,
    isResolved: false,
    isOutdated: false,
    path: file,
    line,
    comments: [
      {
        id: 501,
        author: 'octocat',
        isBot: false,
        association: 'OWNER',
        writtenByThisAccount: false,
        body: 'Rename this.\n\nThe name is short.',
        url: 'https://github.test/pull/12#discussion_r501',
        writtenAt: '2026-10-18T10:00:00Z',
      },
    ],
  }
}

async function shown(threads: readonly unknown[]) {
  const execute = vi.fn(async () => OpenReviewThreads.parse(pullRequest, threads))
  const writeTextOutput = vi.fn()
  await createListReviewThreadsCommand({
    listReviewThreads: { execute },
    formatReviewThreads,
    writeTextOutput,
  }).parseAsync(['node', 'factory', '12'])
  return { execute, writeTextOutput }
}

describe('list-review-threads', () => {
  it('asks for the threads of the pull request', async () => {
    const { execute } = await shown([])

    expect(execute).toHaveBeenCalledWith({ pullRequestNumber: '12' })
  })

  it('shows the unresolved threads file by file', async () => {
    const { writeTextOutput } = await shown([
      thread('PRRT_1', 'src/order.ts', 12),
      thread('PRRT_2', null, null),
    ])

    expect(writeTextOutput).toHaveBeenCalledWith({
      text: [
        'PR: #12 https://github.test/pull/12',
        'Unresolved threads: 2',
        '',
        '## src/order.ts',
        '- Thread: PRRT_1',
        '  Line: 12',
        '  Authors: octocat',
        '  Latest comment: Rename this.',
        '',
        '## no file',
        '- Thread: PRRT_2',
        '  Line: —',
        '  Authors: octocat',
        '  Latest comment: Rename this.',
      ].join('\n'),
      exitCode: 0,
    })
  })
})
