import { describe, expect, it } from 'vitest'
import {
  factoryIn,
  reviewInput,
  startInput,
  startedIn,
  startedRun,
} from './__fixtures__/build-workflow-test-fixtures'
import {
  finding,
  recordedWorld,
  succeeded,
} from './__fixtures__/build-workflow-expectation-fixtures'
import { generated } from './__fixtures__/agent-test-fixtures'
import { StubFailure } from './__fixtures__/command-test-fixtures'

class NoGuidanceInWorktree extends Error {}

async function scoresOf(
  workflow: 'start-implementation' | 'review-cycle',
  id: string,
  output: unknown,
) {
  const studio = await factoryIn()
  const scorers = await studio.getWorkflow(workflow).listScorers()
  return await Promise.all(
    Object.entries(scorers)
      .filter(([scorerId]) => scorerId === id)
      .map(async ([, entry]) => (await entry.scorer.run({ input: {}, output })).score),
  )
}

describe('the scorers that say whether a model was good enough', () => {
  it('gives a full score to a plan with items', async () => {
    const output = {
      ...startInput,
      planItems: [{ name: 'do the thing', description: 'Run the checks.' }],
    }

    expect(await scoresOf('start-implementation', 'draft-plan-quality', output)).toStrictEqual([1])
  })

  it('gives no score to a plan without items', async () => {
    const output = { ...startInput, planItems: [] }

    expect(await scoresOf('start-implementation', 'draft-plan-quality', output)).toStrictEqual([0])
  })

  it.each([
    ['name', { name: '  ', description: 'Run the checks.' }],
    ['description', { name: 'do the thing', description: '  ' }],
  ])('marks a plan down when an item has no %s', async (_missing, item) => {
    const output = { ...startInput, planItems: [item] }

    expect(await scoresOf('start-implementation', 'draft-plan-quality', output)).toStrictEqual([
      0.5,
    ])
  })

  it('gives a full score to a pull request in the repository format', async () => {
    const output = {
      ...startInput,
      pullRequestTitle: 'feat(factory): add a review cycle',
      pullRequestBody: [
        '## Description',
        '## Linked Issue',
        '## What Problem Does This PR Solve?',
        '## Acceptance Criteria',
        '## Key Changes',
        '## Validation',
      ].join('\n\n'),
    }

    expect(
      await scoresOf('start-implementation', 'draft-pull-request-quality', output),
    ).toStrictEqual([1])
  })

  it('gives no score to a pull request without a title or a section', async () => {
    const output = { ...startInput, pullRequestTitle: 'Added it', pullRequestBody: '' }

    expect(
      await scoresOf('start-implementation', 'draft-pull-request-quality', output),
    ).toStrictEqual([0])
  })

  it('gives a full score to a reviewer that approved with nothing to say', async () => {
    const output = { state: reviewInput(), verdicts: [], findings: [], unfinished: null }

    expect(await scoresOf('review-cycle', 'code-review-quality', output)).toStrictEqual([1])
  })

  it('marks a reviewer down for a finding with no rule and a thin summary', async () => {
    const output = {
      state: reviewInput(),
      verdicts: [],
      findings: [
        { ...finding, rule: null, summary: 'Bad.' },
        { ...finding, summary: `A domain decision sits in the adapter. ${'x'.repeat(60)}` },
      ],
      unfinished: null,
    }

    expect(await scoresOf('review-cycle', 'code-review-quality', output)).toStrictEqual([0.5])
  })

  it('gives no score to a reviewer that did not finish', async () => {
    const output = {
      state: reviewInput(),
      verdicts: [],
      findings: [],
      unfinished: { reviewer: 'code-review', reason: 'No answer.', changedWorktree: false },
    }

    expect(await scoresOf('review-cycle', 'code-review-quality', output)).toStrictEqual([0])
  })
})

describe('a run that implements an issue', () => {
  it('ends with a pull request that is ready for a person', async () => {
    const { started } = await startedRun()

    expect(started).toStrictEqual(succeeded({ readyForHuman: true, pullRequestNumber: 549 }))
  })

  it('stops before it installs dependencies when the worktree has no AGENTS.md', async () => {
    const installs: unknown[] = []
    await startedRun({
      readRepoGuidance: () => {
        throw new NoGuidanceInWorktree('The worktree has no AGENTS.md.')
      },
      installDependencies: async (request) => {
        installs.push(request)
      },
    })

    expect(installs).toStrictEqual([])
  })

  it('saves its review cycle under its own id', async () => {
    const factory = await factoryIn()
    await startedIn(factory, 'issue-455', startInput)

    const saved = await factory.getWorkflow('review-cycle').getWorkflowRunById('issue-455-review-1')

    expect(saved?.status).toBe('success')
  })

  it('has no pull request number before the pull request is open', async () => {
    const { started } = await startedRun()

    expect(started).toMatchObject({
      steps: { implement: { output: { pullRequestNumber: null } } },
    })
  })

  it('records how it ended', async () => {
    const recorded: unknown[] = []
    await startedRun({
      recordRunOutcome: async ({ runId, status }) => {
        recorded.push({ runId, status })
      },
    })

    expect(recorded).toContainEqual({ runId: 'issue-455', status: 'success' })
  })

  it('records once why it failed', async () => {
    const recorded: unknown[] = []
    await startedRun({
      generate: async () => generated('prose'),
      recordRunOutcome: async ({ status, message }) => {
        recorded.push({ status, message })
      },
    })

    expect(recorded).toStrictEqual([
      {
        status: 'failed',
        message: expect.stringContaining('The planner did not return the expected data'),
      },
    ])
  })

  it('keeps the reason of a failure out of the comment on the issue', async () => {
    const { written, world } = recordedWorld()
    await startedRun({
      ...world,
      generate: async () => {
        throw new StubFailure('The key of the account wrk_42 has expired.')
      },
    })

    expect(written).toStrictEqual([expect.not.stringContaining('wrk_42')])
  })

  it('tells the person on the issue how to start again when it failed', async () => {
    const { written, world } = recordedWorld()
    await startedRun({ ...world, generate: async () => generated('prose') })

    expect(written).toStrictEqual([
      expect.stringMatching(
        /^issue: \[dev-workflow-v3\] The run issue-455 stopped\. The page of the run in the Software Factory shows the reason\.[^]*A new start is a new attempt on a new branch\./,
      ),
    ])
  })
})
