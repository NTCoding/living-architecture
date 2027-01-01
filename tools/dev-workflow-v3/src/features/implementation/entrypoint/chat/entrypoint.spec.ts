import { describe, expect, it } from 'vitest'
import { formatFollowedRun } from '../../../../infra/cli/presentation/followed-run'
import { followingARun, waitingRun } from '../__fixtures__/followed-run-test-fixtures'
import { createChatCommand } from './entrypoint'

async function chatted(...options: readonly string[]) {
  const { execute, writeTextOutput } = followingARun()
  await createChatCommand({
    continueRun: { execute },
    formatFollowedRun,
    writeTextOutput,
  }).parseAsync(['node', 'factory', '600', ...options])
  return { execute, writeTextOutput }
}

describe('chat', () => {
  it('asks the person before the run carries on', async () => {
    const { execute } = await chatted()

    expect(execute).toHaveBeenCalledWith({
      number: '600',
      reply: null,
      seen: { runId: null, version: null },
      askFirst: true,
      interactive: true,
    })
  })

  it('only shows what the run waits for with --no-input', async () => {
    const { execute } = await chatted('--no-input')

    expect(execute).toHaveBeenCalledWith(expect.objectContaining({ interactive: false }))
  })

  it('shows how the run ended', async () => {
    const { writeTextOutput } = await chatted()

    expect(writeTextOutput).toHaveBeenCalledWith(formatFollowedRun(waitingRun))
  })
})
