import { describe, expect, it } from 'vitest'
import { formatFollowedRun } from '../../../../infra/cli/presentation/followed-run'
import { followingARun, runOptions, waitingRun } from '../__fixtures__/followed-run-test-fixtures'
import { createAddressFeedbackCommand } from './entrypoint'

async function addressed(...options: readonly string[]) {
  const { execute, writeTextOutput } = followingARun()
  await createAddressFeedbackCommand({
    startRun: { execute },
    formatFollowedRun,
    writeTextOutput,
  }).parseAsync(['node', 'factory', '12', ...runOptions, ...options])
  return { execute, writeTextOutput }
}

describe('address-feedback', () => {
  it('waits for the approval of the responses unless told otherwise', async () => {
    const { execute } = await addressed()

    expect(execute).toHaveBeenCalledWith({
      workflow: 'address-pull-request-feedback',
      number: '12',
      model: 'zai/glm-5.3',
      observerModel: 'zai/glm-5.3-flash',
      thinking: 'low',
      reviewers: undefined,
      approvals: true,
      interactive: true,
    })
  })

  it('runs straight through with --no-approvals', async () => {
    const { execute } = await addressed('--no-approvals')

    expect(execute).toHaveBeenCalledWith(expect.objectContaining({ approvals: false }))
  })

  it('shows how the run ended', async () => {
    const { writeTextOutput } = await addressed()

    expect(writeTextOutput).toHaveBeenCalledWith(formatFollowedRun(waitingRun))
  })
})
