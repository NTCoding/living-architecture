import { describe, expect, it } from 'vitest'
import { finishedRun, followsToTheEnd } from './__fixtures__/run-test-fixtures'
import { StartRun } from './start-run'
import type { StartRunInput } from './start-run'

async function started(overrides: Partial<StartRunInput> = {}, existing: readonly string[] = []) {
  const followRun = followsToTheEnd()
  const result = await new StartRun(async () => existing, followRun, '/worktrees').execute({
    workflow: 'start-implementation',
    number: '600',
    model: 'zai/glm-5.3',
    observerModel: 'zai/glm-5.3-flash',
    thinking: 'low',
    reviewers: undefined,
    approvals: true,
    interactive: false,
    ...overrides,
  })
  return { result, followed: followRun.mock.calls[0]?.[0] }
}

describe('StartRun', () => {
  it('returns how the run ended', async () => {
    expect((await started()).result).toStrictEqual(finishedRun)
  })

  it('starts an issue with everything the workflow needs', async () => {
    const { followed } = await started()

    expect(followed?.begin).toStrictEqual({
      kind: 'start',
      input: {
        issueNumber: 600,
        attempt: 1,
        model: 'zai/glm-5.3',
        observerModel: 'zai/glm-5.3-flash',
        thinking: 'low',
        reviewers: ['architecture-review', 'code-review', 'bug-scanner', 'task-check'],
        approvals: true,
        worktreesDirectory: '/worktrees',
      },
    })
  })

  it('starts the next attempt when the issue already had a run', async () => {
    const { followed } = await started({}, ['issue-600', 'issue-600-2'])

    expect(followed?.runId).toBe('issue-600-3')
  })

  it('tells the workflow which attempt it is', async () => {
    const { followed } = await started({}, ['issue-600', 'issue-600-2'])

    expect(followed?.begin).toMatchObject({ input: { attempt: 3 } })
  })

  it.each(['review-pull-request', 'address-pull-request-feedback'] as const)(
    'starts %s on the pull request',
    async (workflow) => {
      const { followed } = await started({ workflow, number: '12' }, ['pull-request-12'])

      expect(followed?.begin).toMatchObject({
        input: { pullRequestNumber: 12, runId: 'pull-request-12-2', subject: 'pull-request-12' },
      })
    },
  )

  it('runs only the chosen reviewers', async () => {
    const { followed } = await started({ reviewers: ['code-review'] })

    expect(followed?.begin).toMatchObject({ input: { reviewers: ['code-review'] } })
  })

  it('rejects a number that is not one', async () => {
    await expect(started({ number: 'six' })).rejects.toThrow('a positive integer. Got six.')
  })

  it('rejects a reviewer that the factory does not have', async () => {
    await expect(started({ reviewers: ['style-police'] })).rejects.toThrow('style-police')
  })
})
