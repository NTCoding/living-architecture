import { describe, expect, it } from 'vitest'
import {
  githubChecks,
  helpfulModel,
  resolutionsFor,
  startedOnPullRequest,
  startedReview,
  startedRun,
} from './__fixtures__/build-workflow-test-fixtures'
import type { World } from './__fixtures__/build-workflow-test-fixtures'
import {
  finding,
  isReviewer,
  recordedWorld,
  succeeded,
  suspended,
} from './__fixtures__/build-workflow-expectation-fixtures'
import { generated } from './__fixtures__/agent-test-fixtures'
import {
  codeRabbitReview,
  conversation,
  reviewThread,
  reviewedCommit,
} from './__fixtures__/conversation-test-fixtures'

type Checks = ReturnType<typeof githubChecks>

const GREEN = githubChecks({ main: 'passed' })
const RED = githubChecks({ main: 'failed' })

const LAST = -1

/**
 * A branch whose checks depend on its newest commit: the first ones belong to the work that the
 * run started with, the next ones to the next commit, and the last ones stay. The implementer makes
 * a commit for every feedback, unless it finds nothing to change.
 */
function branchWithChecks(
  perCommit: readonly Checks[],
  behaviour: {
    readonly agentsChangeNothing?: boolean
    readonly afterRunningAgain?: Checks
    readonly personCommits?: boolean
    readonly personLeavesChanges?: boolean
  } = {},
) {
  const commits = [reviewedCommit]
  const feedback: string[] = []
  const ranAgain: string[] = []
  const pulls: string[] = []
  const newest = () => String(commits.at(LAST))
  const commit = () => {
    commits.push(`commit-${String(commits.length + 1)}`)
  }
  const world = {
    readChecks: async ({ commitSha }) => {
      if (commitSha !== newest()) return githubChecks({})
      if (ranAgain.length > 0 && behaviour.afterRunningAgain !== undefined) {
        return behaviour.afterRunningAgain
      }
      return perCommit[commits.length - 1] ?? perCommit.at(LAST)
    },
    runFailedChecksAgain: async (urls) => {
      ranAgain.push(...urls)
    },
    pullBranch: async ({ branch }) => {
      pulls.push(branch)
      if (behaviour.personCommits === true) commit()
    },
    checkWorkCommitted: async ({ from }) => ({
      clean: pulls.length === 0 || behaviour.personLeavesChanges !== true,
      hasCommit: from !== newest(),
      sha: newest(),
      status: ' M src/order.ts',
      changedFiles: ['src/order.ts'],
    }),
    readConversation: async () =>
      conversation({ reviews: [codeRabbitReview({ commitSha: newest() })] }),
    generate: async (request) => {
      if (!request.prompt.startsWith('Here is the feedback')) return await helpfulModel(request)
      feedback.push(request.prompt)
      if (behaviour.agentsChangeNothing === true) {
        return resolutionsFor(request.prompt, 'not-addressed')
      }
      commit()
      return resolutionsFor(request.prompt)
    },
  } satisfies Partial<World>
  return { world, commits, feedback, ranAgain }
}

describe('the checks on GitHub', () => {
  it('have to pass before the run is ready for a person', async () => {
    const { world } = branchWithChecks([GREEN])
    const { started } = await startedRun(world)

    expect(started).toStrictEqual(
      succeeded({ readyForHuman: true, cycleNumber: 1, githubChecks: 'passed' }),
    )
  })

  it('go to the implementer with their log when they fail', async () => {
    const { world, feedback } = branchWithChecks([RED, GREEN])
    await startedRun(world)

    expect(feedback).toStrictEqual([
      expect.stringMatching(/The check main failed: .+\n.+\n<log>\nThe reason why main failed\./),
    ])
  })

  it('are looked at again after the implementer fixed them', async () => {
    const { world } = branchWithChecks([RED, GREEN])
    const { started } = await startedRun(world)

    expect(started).toStrictEqual(
      succeeded({ approved: true, cycleNumber: 2, commitSha: 'commit-2', githubChecks: 'passed' }),
    )
  })

  it('are no longer recorded as failed once they pass', async () => {
    const { world } = branchWithChecks([RED, GREEN])
    const { started } = await startedRun(world)

    expect(started).toStrictEqual(succeeded({ failedChecks: [] }))
  })

  it('are named on the pull request when they fail', async () => {
    const { written, world } = recordedWorld()
    await startedRun({ ...branchWithChecks([RED, GREEN]).world, ...world })

    expect(written).toContain(
      `pull request: [dev-workflow-v3] [cycle 1] These checks failed on GitHub for the commit ${reviewedCommit}:\n\n- [main](https://github.test/checks/main)`,
    )
  })

  it('get a reply on the pull request once they are fixed', async () => {
    const { written, world } = recordedWorld()
    await startedRun({ ...branchWithChecks([RED, GREEN]).world, ...world })

    expect(written).toContain(
      'pull request: [dev-workflow-v3] [cycle 1] The port is used now.\n\nIn reply to: Failed checks on GitHub: main',
    )
  })

  it('wait for the approval of the person before the implementer changes anything', async () => {
    const { world, feedback } = branchWithChecks([RED, GREEN])
    const { started } = await startedReview(world, { fixApproval: true })

    expect([started, feedback]).toStrictEqual([
      suspended('wait-for-responses-approval', {
        kind: 'responses',
        conversations: [expect.objectContaining({ title: 'Checks on GitHub failed' })],
        responses: [expect.objectContaining({ summary: 'Failed checks on GitHub: main' })],
      }),
      [],
    ])
  })
})

describe('the checks that the implementer does not fix', () => {
  it('run again', async () => {
    const { world, ranAgain } = branchWithChecks([RED], {
      agentsChangeNothing: true,
      afterRunningAgain: GREEN,
    })
    await startedRun(world)

    expect(ranAgain).toStrictEqual(['https://github.test/checks/main'])
  })

  it('do not stop the run when they pass the second time', async () => {
    const { world } = branchWithChecks([RED], {
      agentsChangeNothing: true,
      afterRunningAgain: GREEN,
    })
    const { started } = await startedRun(world)

    expect(started).toStrictEqual(succeeded({ readyForHuman: true, githubChecks: 'passed' }))
  })

  it('make the run wait for a person when they fail again', async () => {
    const { world } = branchWithChecks([RED], { agentsChangeNothing: true })
    const { started } = await startedRun(world)

    expect(started).toStrictEqual(
      suspended('review-cycle', {
        kind: 'stopped',
        text: expect.stringContaining(
          'but they still fail:\n\n- [main](https://github.test/checks/main)',
        ),
      }),
    )
  })

  it('make the run wait for a person in the last cycle', async () => {
    const { world, feedback } = branchWithChecks([RED])
    const { started } = await startedRun(world)

    expect([started, feedback.length]).toStrictEqual([
      suspended('review-cycle', {
        kind: 'stopped',
        text: expect.stringContaining('but they still fail'),
      }),
      5,
    ])
  })

  it('pass once the person commits a fix', async () => {
    const { world } = branchWithChecks([RED, GREEN], {
      agentsChangeNothing: true,
      personCommits: true,
    })
    const { run } = await startedRun(world)

    const finished = await run.resume({ resumeData: { kind: 'continue' } })

    expect(finished).toStrictEqual(
      succeeded({ readyForHuman: true, commitSha: 'commit-2', githubChecks: 'passed' }),
    )
  })

  it('keep the run waiting while the person has changes without a commit', async () => {
    const { world } = branchWithChecks([RED], {
      agentsChangeNothing: true,
      personLeavesChanges: true,
    })
    const { run } = await startedRun(world)

    const waiting = await run.resume({ resumeData: { kind: 'continue' } })

    expect(waiting).toStrictEqual(
      suspended('review-cycle', {
        kind: 'stopped',
        text: expect.stringContaining('has changes without a commit:\n\n```text\n M src/order.ts'),
      }),
    )
  })

  it('run again when the person continues without a commit', async () => {
    const { world, ranAgain } = branchWithChecks([RED], { agentsChangeNothing: true })
    const { run } = await startedRun(world)

    await run.resume({ resumeData: { kind: 'continue' } })

    expect(ranAgain).toHaveLength(2)
  })

  it('are left out when the person says so', async () => {
    const { written, world } = recordedWorld()
    const branch = branchWithChecks([RED], { agentsChangeNothing: true })
    const { run } = await startedRun({ ...branch.world, ...world })

    await run.resume({ resumeData: { kind: 'skip' } })

    expect(written.at(LAST)).toContain(
      'Not all checks on GitHub passed. A person decided to go on without them.',
    )
  })

  it.each([
    { commits: 'no fix', personCommits: false, stillFail: ['lint'] },
    { commits: 'a fix', personCommits: true, stillFail: [] },
  ])(
    'are recorded as they were at the stop when the person leaves them out with $commits',
    async ({ personCommits, stillFail }) => {
      const { world } = branchWithChecks([githubChecks({ main: 'failed', lint: 'failed' })], {
        agentsChangeNothing: true,
        afterRunningAgain: githubChecks({ main: 'passed', lint: 'failed' }),
        personCommits,
      })
      const { run } = await startedRun(world)

      const finished = await run.resume({ resumeData: { kind: 'skip' } })

      expect(finished).toStrictEqual(
        succeeded({
          githubChecks: 'left-out',
          failedChecks: stillFail.map((name) => ({
            name,
            url: `https://github.test/checks/${name}`,
          })),
        }),
      )
    },
  )

  it('keep the run waiting after a reply that does not fit', async () => {
    const { world } = branchWithChecks([RED], { agentsChangeNothing: true })
    const { run } = await startedRun(world)

    const waiting = await run.resume({ resumeData: { kind: 'approve' } })

    expect(waiting).toStrictEqual(suspended('review-cycle', { kind: 'stopped' }))
  })
})

describe('the checks after the last review', () => {
  function reviewersThatNeverApprove(branch: ReturnType<typeof branchWithChecks>) {
    const asked: string[] = []
    const generate: World['generate'] = async (request) => {
      if (!isReviewer(request.agentId)) return await branch.world.generate(request)
      asked.push(request.agentId)
      return generated({ status: 'OPEN_FEEDBACK', findings: [finding] })
    }
    return { asked, world: { ...branch.world, generate } }
  }

  it('are fixed without another review', async () => {
    const branch = branchWithChecks([GREEN, GREEN, GREEN, RED, GREEN])
    const { asked, world } = reviewersThatNeverApprove(branch)
    const { started } = await startedRun(world)

    expect([started, asked.length]).toStrictEqual([
      succeeded({ cycleNumber: 5, limitReached: true, githubChecks: 'passed' }),
      12,
    ])
  })

  it('are the only feedback that the implementer still gets', async () => {
    const branch = branchWithChecks([GREEN, GREEN, GREEN, RED, GREEN])
    await startedRun(reviewersThatNeverApprove(branch).world)

    expect(branch.feedback.at(LAST)).not.toContain(finding.summary)
  })
})

describe('checks that never finish', () => {
  it.each([
    ['conflicts', githubChecks({}, true), 'because it has conflicts'],
    [
      'no checks',
      githubChecks({}),
      'The newest commit of [the pull request](https://github.test/pull/549) has no check.',
    ],
    [
      'a check that hangs',
      githubChecks({ main: 'running' }),
      'The checks on GitHub still run after an hour',
    ],
  ])('make the run wait for a person: %s', async (_why, checks, text) => {
    const { started } = await startedRun(branchWithChecks([checks]).world)

    expect(started).toStrictEqual(
      suspended('review-cycle', { kind: 'stopped', text: expect.stringContaining(text) }),
    )
  })
})

describe('the checks of a pull request without a run', () => {
  it('have to pass before the work on the comments is done', async () => {
    const { world } = branchWithChecks([GREEN])
    const { started } = await startedOnPullRequest('address-pull-request-feedback', world)

    expect(started).toStrictEqual(succeeded({ githubChecks: 'passed', checkedSha: reviewedCommit }))
  })

  it('go to the implementer until they pass', async () => {
    const { world, feedback } = branchWithChecks([RED, RED, GREEN])
    const { started } = await startedOnPullRequest('address-pull-request-feedback', world)

    expect([started, feedback.length]).toStrictEqual([
      succeeded({ githubChecks: 'passed', commitSha: 'commit-3' }),
      2,
    ])
  })

  it('are read after the comments are addressed', async () => {
    const { world, feedback } = branchWithChecks([RED, GREEN])
    const { started } = await startedOnPullRequest('address-pull-request-feedback', {
      ...world,
      readConversation: async () =>
        conversation({ threads: feedback.length === 0 ? [reviewThread()] : [] }),
    })

    expect([started, feedback]).toStrictEqual([
      succeeded({ githubChecks: 'passed', commitSha: 'commit-2' }),
      [expect.stringContaining('Use the port.')],
    ])
  })

  it('do not start a review', async () => {
    const asked: string[] = []
    const { world } = branchWithChecks([RED, GREEN])
    await startedOnPullRequest('address-pull-request-feedback', {
      ...world,
      generate: async (request) => {
        asked.push(request.agentId)
        return await world.generate(request)
      },
    })

    expect(asked.filter((agentId) => isReviewer(agentId))).toStrictEqual([])
  })

  it('make the run wait for a person when the agents do not fix them', async () => {
    const { world } = branchWithChecks([RED], { agentsChangeNothing: true })
    const { started } = await startedOnPullRequest('address-pull-request-feedback', world)

    expect(started).toStrictEqual(suspended('review-cycle', { kind: 'stopped' }))
  })
})
