import { describe, expect, it } from 'vitest'
import { formatFollowedRun } from '../../../../infra/cli/presentation/followed-run'
import { followingARun, runOptions, waitingRun } from '../__fixtures__/followed-run-test-fixtures'
import { createReviewPullRequestCommand } from './entrypoint'

async function reviewed(...options: readonly string[]) {
  const { execute, writeTextOutput } = followingARun()
  await createReviewPullRequestCommand({
    startRun: { execute },
    formatFollowedRun,
    writeTextOutput,
  }).parseAsync(['node', 'factory', '12', ...runOptions, ...options])
  return { execute, writeTextOutput }
}

describe('review-pull-request', () => {
  it('reviews the pull request with every reviewer', async () => {
    const { execute } = await reviewed()

    expect(execute).toHaveBeenCalledWith({
      workflow: 'review-pull-request',
      number: '12',
      model: 'zai/glm-5.3',
      observerModel: 'zai/glm-5.3-flash',
      thinking: 'low',
      reviewers: undefined,
      approvals: { plan: false, fixes: true },
      interactive: true,
    })
  })

  it('runs only the reviewers in --reviewers', async () => {
    const { execute } = await reviewed('--reviewers', 'bug-scanner')

    expect(execute).toHaveBeenCalledWith(expect.objectContaining({ reviewers: ['bug-scanner'] }))
  })

  it('shows how the run ended', async () => {
    const { writeTextOutput } = await reviewed()

    expect(writeTextOutput).toHaveBeenCalledWith(formatFollowedRun(waitingRun))
  })
})
