import { describe, expect, it, vi } from 'vitest'
import { FactoryRuns } from '@living-architecture/dev-workflow-v3-use-cases/queries/factory-runs'
import { createRunsCommand } from './entrypoint'
import { formatRuns } from './format-runs'

const run = {
  runId: 'issue-600',
  status: 'success',
  createdAt: '2026-10-18T10:00:00.000Z',
  suspendPayload: null,
}

async function shown(saved: Parameters<typeof FactoryRuns.from>[0]) {
  const execute = vi.fn(async () => FactoryRuns.from(saved, () => false))
  const writeTextOutput = vi.fn()
  await createRunsCommand({ listRuns: { execute }, formatRuns, writeTextOutput }).parseAsync([
    'node',
    'factory',
  ])
  return { execute, writeTextOutput }
}

describe('runs', () => {
  it('asks for every run', async () => {
    const { execute } = await shown([])

    expect(execute).toHaveBeenCalledWith({ onlyWaiting: false })
  })

  it('shows every run with its status', async () => {
    const { writeTextOutput } = await shown([
      run,
      { ...run, runId: 'issue-600-2', status: 'failed', createdAt: '2026-10-19T10:00:00.000Z' },
    ])

    expect(writeTextOutput).toHaveBeenCalledWith({
      text: 'issue-600 success\nissue-600-2 failed',
      exitCode: 0,
    })
  })

  it('admits that there are no runs yet', async () => {
    const { writeTextOutput } = await shown([])

    expect(writeTextOutput).toHaveBeenCalledWith({ text: 'No runs yet.', exitCode: 0 })
  })
})
