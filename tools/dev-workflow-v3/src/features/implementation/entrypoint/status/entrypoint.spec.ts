import { describe, expect, it, vi } from 'vitest'
import { FactoryRuns } from '@living-architecture/dev-workflow-v3-use-cases/queries/factory-runs'
import { createStatusCommand } from './entrypoint'
import { formatWaitingRuns } from './format-waiting-runs'

async function shown() {
  const execute = vi.fn(async () => FactoryRuns.from([], () => false))
  const writeTextOutput = vi.fn()
  await createStatusCommand({
    listRuns: { execute },
    formatWaitingRuns,
    writeTextOutput,
  }).parseAsync(['node', 'factory'])
  return { execute, writeTextOutput }
}

describe('status', () => {
  it('asks only for the runs that wait', async () => {
    const { execute } = await shown()

    expect(execute).toHaveBeenCalledWith({ onlyWaiting: true })
  })

  it('shows the runs that wait', async () => {
    const { writeTextOutput } = await shown()

    expect(writeTextOutput).toHaveBeenCalledWith({ text: 'No run needs your reply.', exitCode: 0 })
  })
})
