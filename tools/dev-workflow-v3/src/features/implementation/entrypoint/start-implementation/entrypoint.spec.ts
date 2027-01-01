import { describe, expect, it } from 'vitest'
import { formatFollowedRun } from '../../../../infra/cli/presentation/followed-run'
import { followingARun, runOptions, waitingRun } from '../__fixtures__/followed-run-test-fixtures'
import { createStartImplementationCommand } from './entrypoint'

async function started(...options: readonly string[]) {
  const { execute, writeTextOutput } = followingARun()
  await createStartImplementationCommand({
    startRun: { execute },
    formatFollowedRun,
    writeTextOutput,
  }).parseAsync(['node', 'factory', '600', ...runOptions, ...options])
  return { execute, writeTextOutput }
}

describe('start-implementation', () => {
  it('asks for both approvals unless told otherwise', async () => {
    const { execute } = await started()

    expect(execute).toHaveBeenCalledWith({
      workflow: 'start-implementation',
      number: '600',
      model: 'zai/glm-5.3',
      observerModel: 'zai/glm-5.3-flash',
      thinking: 'low',
      reviewers: undefined,
      approvals: { plan: true, fixes: true },
      interactive: true,
    })
  })

  it.each([
    ['--no-plan-approval', { plan: false, fixes: true }],
    ['--no-fix-approval', { plan: true, fixes: false }],
  ])('leaves an approval out with %s', async (option, approvals) => {
    const { execute } = await started(option)

    expect(execute).toHaveBeenCalledWith(expect.objectContaining({ approvals }))
  })

  it('never asks in the terminal with --no-input', async () => {
    const { execute } = await started('--no-input')

    expect(execute).toHaveBeenCalledWith(expect.objectContaining({ interactive: false }))
  })

  it('runs only the reviewers in --reviewers', async () => {
    const { execute } = await started('--reviewers', 'code-review,task-check')

    expect(execute).toHaveBeenCalledWith(
      expect.objectContaining({ reviewers: ['code-review', 'task-check'] }),
    )
  })

  it('shows how the run ended', async () => {
    const { writeTextOutput } = await started()

    expect(writeTextOutput).toHaveBeenCalledWith(formatFollowedRun(waitingRun))
  })
})
