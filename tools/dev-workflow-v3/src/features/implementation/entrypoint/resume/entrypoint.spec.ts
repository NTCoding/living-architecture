import { describe, expect, it } from 'vitest'
import { formatFollowedRun } from '../../../../infra/cli/presentation/followed-run'
import { followingARun, waitingRun } from '../__fixtures__/followed-run-test-fixtures'
import { createResumeCommand } from './entrypoint'
import { parseReplyOptions } from './parse-reply-options'

async function resumed(...options: readonly string[]) {
  const { execute, writeTextOutput } = followingARun()
  await createResumeCommand({
    continueRun: { execute },
    parseReplyOptions,
    formatFollowedRun,
    writeTextOutput,
  }).parseAsync(['node', 'factory', '600', ...options])
  return { execute, writeTextOutput }
}

describe('resume', () => {
  it.each([
    [['--approve'], { kind: 'approve' }],
    [['--skip'], { kind: 'skip' }],
    [['--answer', 'Bytes.'], { kind: 'answer', answer: 'Bytes.', conversation: null }],
    [
      ['--answer', 'Bytes.', '--conversation', '2'],
      { kind: 'answer', answer: 'Bytes.', conversation: 2 },
    ],
    [[], null],
  ])('passes on the reply in %j', async (options, reply) => {
    const { execute } = await resumed(...options)

    expect(execute).toHaveBeenCalledWith({
      number: '600',
      reply,
      seen: { runId: null, version: null },
      askFirst: false,
      interactive: true,
    })
  })

  it('passes on what the caller saw', async () => {
    const { execute } = await resumed(
      '--approve',
      '--seen-run',
      'issue-600-2',
      '--seen-version',
      '07b24d77',
    )

    expect(execute).toHaveBeenCalledWith(
      expect.objectContaining({ seen: { runId: 'issue-600-2', version: '07b24d77' } }),
    )
  })

  it('never asks in the terminal with --no-input', async () => {
    const { execute } = await resumed('--no-input')

    expect(execute).toHaveBeenCalledWith(expect.objectContaining({ interactive: false }))
  })

  it('shows how the run ended', async () => {
    const { writeTextOutput } = await resumed('--approve')

    expect(writeTextOutput).toHaveBeenCalledWith(formatFollowedRun(waitingRun))
  })
})
