import { describe, expect, it } from 'vitest'
import {
  factoryIn,
  helpfulModel,
  reviewInput,
  startInput,
  startedIn,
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
import { finishedWork, generated, plan, stoppedBecause } from './__fixtures__/agent-test-fixtures'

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

describe('a run that builds an issue', () => {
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

  it('tells the person on the issue how to start again when it failed', async () => {
    const { written, world } = recordedWorld()
    await startedRun({ ...world, generate: async () => generated('prose') })

    expect(written).toStrictEqual([
      expect.stringMatching(
        /^issue: \[dev-workflow-v3\] The run issue-455 stopped\.[^]*A new start is a new attempt on a new branch\./,
      ),
    ])
  })
})

describe('the approval of the plan', () => {
  it('waits for a person after the plan is on the issue', async () => {
    const { written, world } = recordedWorld()
    const { started } = await startedRun(world, { approvals: true })

    expect(started).toStrictEqual(
      suspended('wait-for-plan-approval', {
        kind: 'plan',
        plan: '### 1. do the thing\n\nChange the thing, then run its checks.',
      }),
    )
    expect(written).toStrictEqual([expect.stringContaining('resume 455 --approve')])
  })

  it('waits by default', async () => {
    const { started } = await startedRun({}, { approvals: undefined })

    expect(started.status).toBe('suspended')
  })

  it('implements the plan once the person approves it', async () => {
    const prompts: string[] = []
    const { run } = await startedRun(
      {
        generate: async (request) => {
          if (request.agentId === 'implementer') prompts.push(request.prompt)
          return await helpfulModel(request)
        },
      },
      { approvals: true },
    )

    const finished = await run.resume({ resumeData: { kind: 'approve' } })

    expect(finished).toStrictEqual(succeeded({ readyForHuman: true }))
    expect(prompts[0]).toContain('### 1. do the thing')
  })

  it('asks again with a new plan when the person wants a change', async () => {
    const { written, world } = recordedWorld()
    const { run } = await startedRun(
      {
        ...world,
        generate: async (request) =>
          request.prompt.includes('Leave the adapter alone.')
            ? generated({ ...plan, items: [{ name: 'the smaller thing', description: 'Do it.' }] })
            : await helpfulModel(request),
      },
      { approvals: true },
    )

    const again = await run.resume({
      resumeData: { kind: 'change', changes: 'Leave the adapter alone.' },
    })

    expect(again).toStrictEqual(
      suspended('wait-for-plan-approval', {
        plan: '### 1. the smaller thing\n\nDo it.',
        earlierWords: ['Leave the adapter alone.'],
      }),
    )
    expect(written.at(-1)).toContain('### 1. the smaller thing')
  })

  it('implements the plan that the person saw last', async () => {
    const prompts: string[] = []
    const { run } = await startedRun(
      {
        generate: async (request) => {
          if (request.agentId === 'implementer') prompts.push(request.prompt)
          return request.prompt.includes('Leave the adapter alone.')
            ? generated({ ...plan, items: [{ name: 'the smaller thing', description: 'Do it.' }] })
            : await helpfulModel(request)
        },
      },
      { approvals: true },
    )
    await run.resume({ resumeData: { kind: 'change', changes: 'Leave the adapter alone.' } })

    await run.resume({ resumeData: { kind: 'approve' } })

    expect(prompts[0]).toContain('### 1. the smaller thing')
  })

  it('shows the reviewers the words of the person before the plan they approved', async () => {
    const reviews: string[] = []
    const { run } = await startedRun(
      {
        generate: async (request) => {
          if (isReviewer(request.agentId)) reviews.push(request.prompt)
          return await helpfulModel(request)
        },
      },
      { approvals: true },
    )
    await run.resume({ resumeData: { kind: 'change', changes: 'Leave the adapter alone.' } })

    await run.resume({ resumeData: { kind: 'approve' } })

    expect(reviews[0]).toMatch(
      /<decision>\nA person said about the plan: Leave the adapter alone\.\n<\/decision>\n<decision>\nA person approved this plan:\n### 1\./,
    )
  })

  it('keeps waiting when the reply does not fit', async () => {
    const { run } = await startedRun({}, { approvals: true })

    const again = await run.resume({ resumeData: { kind: 'continue' } })

    expect(again).toStrictEqual(suspended('wait-for-plan-approval', { kind: 'plan' }))
  })

  it('waits for the planner when it has a question about the change', async () => {
    const { run } = await startedRun(
      {
        generate: async (request) =>
          request.prompt.includes('Use the port.')
            ? stoppedBecause('suspended', { question: 'Which port?' })
            : await helpfulModel(request),
      },
      { approvals: true },
    )

    const asked = await run.resume({ resumeData: { kind: 'change', changes: 'Use the port.' } })

    expect(asked).toStrictEqual(
      suspended('wait-for-plan-approval', { kind: 'question', question: 'Which port?' }),
    )
  })

  it('writes the plan again with the answer to the question of the planner', async () => {
    const prompts: string[] = []
    const { run } = await startedRun(
      {
        generate: async (request) => {
          prompts.push(request.prompt)
          return prompts.length === 2
            ? stoppedBecause('suspended', { question: 'Which port?' })
            : await helpfulModel(request)
        },
      },
      { approvals: true },
    )
    await run.resume({ resumeData: { kind: 'change', changes: 'Use the port.' } })

    const again = await run.resume({ resumeData: { kind: 'answer', answer: 'The existing one.' } })

    expect(prompts[2]).toContain('Question: Which port?\nAnswer: The existing one.')
    expect(again).toStrictEqual(suspended('wait-for-plan-approval', { kind: 'plan' }))
  })

  it('shows the planner the newest plan and every request after its own question', async () => {
    const prompts: string[] = []
    const { run } = await startedRun(
      {
        generate: async (request) => {
          prompts.push(request.prompt)
          if (prompts.length === 3) return stoppedBecause('suspended', { question: 'Which port?' })
          return prompts.length === 2
            ? generated({ ...plan, items: [{ name: 'the smaller thing', description: 'Do it.' }] })
            : await helpfulModel(request)
        },
      },
      { approvals: true },
    )
    await run.resume({ resumeData: { kind: 'change', changes: 'Do less.' } })
    await run.resume({ resumeData: { kind: 'change', changes: 'Use a port.' } })

    await run.resume({ resumeData: { kind: 'answer', answer: 'The existing one.' } })

    expect(prompts[3]).toMatch(
      /<plan>\n### 1\. the smaller thing[^]*Do less\.[^]*Use a port\.[^]*Answer: The existing one\./,
    )
  })

  it('records the approved scope changes in the pull request', async () => {
    const bodies: string[] = []
    const { run } = await startedRun(
      {
        generate: async (request) =>
          request.agentId === 'planner'
            ? generated({ ...plan, scopeChanges: ['The adapter stays, because it is shared.'] })
            : await helpfulModel(request),
        openPullRequest: async ({ description }) => {
          bodies.push(description)
          return { number: 549, url: 'https://github.test/pull/549' }
        },
      },
      { approvals: true },
    )

    await run.resume({ resumeData: { kind: 'approve' } })

    expect(bodies[0]).toMatch(
      /## Approved scope amendment[^]*The adapter stays, because it is shared\./,
    )
  })
})

describe('the question of a planner in a run without approvals', () => {
  const askingPlanner: Partial<World> = {
    generate: async (request) =>
      request.agentId === 'planner'
        ? generated({ ...plan, needsInput: true, question: 'Bytes or lines?' })
        : await helpfulModel(request),
  }

  it('makes the run wait', async () => {
    const { started } = await startedRun(askingPlanner)

    expect(started).toStrictEqual(
      suspended('wait-for-plan-approval', { kind: 'question', question: 'Bytes or lines?' }),
    )
  })

  it('goes to the implementer with the answer', async () => {
    const prompts: string[] = []
    const { run } = await startedRun({
      generate: async (request) => {
        if (request.agentId === 'implementer') prompts.push(request.prompt)
        return request.agentId === 'planner'
          ? generated({ ...plan, needsInput: true, question: 'Bytes or lines?' })
          : await helpfulModel(request)
      },
    })

    await run.resume({ resumeData: { kind: 'answer', answer: 'Bytes.' } })

    expect(prompts[0]).toContain(
      '<question>\nBytes or lines?\n</question>\n\n<answer>\nBytes.\n</answer>',
    )
  })
})

describe('the question of an implementer', () => {
  const askingOnce = (prompts: string[], question: string | null): Partial<World> => ({
    generate: async (request) => {
      if (request.agentId === 'planner') {
        return generated({ ...plan, needsInput: question !== null, question })
      }
      if (request.agentId !== 'implementer') return await helpfulModel(request)
      prompts.push(request.prompt)
      return prompts.length === 1
        ? stoppedBecause('suspended', { question: 'Which port?' })
        : generated(finishedWork)
    },
  })

  it('does not make it forget what the person answered to the planner', async () => {
    const prompts: string[] = []
    const { run } = await startedRun(askingOnce(prompts, 'Bytes or lines?'))
    await run.resume({ resumeData: { kind: 'answer', answer: 'Bytes.' } })

    await run.resume({ resumeData: { kind: 'answer', answer: 'The existing one.' } })

    expect(prompts[1]).toMatch(/Answer: Bytes\.[^]*The existing one\./)
  })

  it('does not repeat the plan that the person approved', async () => {
    const prompts: string[] = []
    const { run } = await startedRun(askingOnce(prompts, null), { approvals: true })
    await run.resume({ resumeData: { kind: 'approve' } })

    await run.resume({ resumeData: { kind: 'answer', answer: 'The existing one.' } })

    expect(prompts[1]?.split('### 1. do the thing')).toHaveLength(2)
  })
})

describe('an agent that stops before its work is done', () => {
  it.each([
    ['draft-plan', 'planner'],
    ['implement', 'implementer'],
  ])('makes the run wait in %s', async (step, agentId) => {
    const { started } = await startedRun({
      generate: async (request) =>
        request.agentId === agentId
          ? stoppedBecause('suspended', { question: 'Which port?' })
          : await helpfulModel(request),
    })

    expect(started).toStrictEqual(suspended(step, { kind: 'question', question: 'Which port?' }))
  })

  it.each([
    ['draft-plan', 'planner'],
    ['implement', 'implementer'],
  ])('keeps %s waiting when the reply does not fit', async (step, agentId) => {
    const { run } = await startedRun({
      generate: async (request) =>
        request.agentId === agentId
          ? stoppedBecause('suspended', { question: 'Which port?' })
          : await helpfulModel(request),
    })

    const again = await run.resume({ resumeData: { kind: 'approve' } })

    expect(again).toStrictEqual(suspended(step, { kind: 'question', question: 'Which port?' }))
  })

  it('gives the answer of the person to the planner', async () => {
    const prompts: string[] = []
    const { run } = await startedRun({
      generate: async (request) => {
        prompts.push(request.prompt)
        return prompts.length === 1
          ? stoppedBecause('suspended', { question: 'Which port?' })
          : await helpfulModel(request)
      },
    })

    await run.resume({ resumeData: { kind: 'answer', answer: 'The existing one.' } })

    expect(prompts[1]).toContain('Question: Which port?\nAnswer: The existing one.')
  })

  it.each(['planner', 'implementer'])(
    'gives every earlier answer to the %s when it asks again',
    async (agentId) => {
      const prompts: string[] = []
      const { run } = await startedRun({
        generate: async (request) => {
          if (request.agentId !== agentId) return await helpfulModel(request)
          prompts.push(request.prompt)
          return prompts.length < 3
            ? stoppedBecause('suspended', { question: `Question ${String(prompts.length)}?` })
            : await helpfulModel(request)
        },
      })
      await run.resume({ resumeData: { kind: 'answer', answer: 'The first answer.' } })

      await run.resume({ resumeData: { kind: 'answer', answer: 'The second answer.' } })

      expect(prompts[2]).toMatch(/Question 1\?\nAnswer: The first answer\.[^]*The second answer\./)
    },
  )

  it('gives every answer of the person to the reviewers', async () => {
    const reviews: string[] = []
    const implementations: string[] = []
    const { run } = await startedRun({
      generate: async (request) => {
        if (isReviewer(request.agentId)) reviews.push(request.prompt)
        if (request.agentId !== 'implementer') return await helpfulModel(request)
        implementations.push(request.prompt)
        return implementations.length < 3
          ? stoppedBecause('suspended', { question: 'Which port?' })
          : generated(finishedWork)
      },
    })
    await run.resume({ resumeData: { kind: 'answer', answer: 'The first answer.' } })

    await run.resume({ resumeData: { kind: 'answer', answer: 'The second answer.' } })

    expect(reviews[0]).toMatch(/The first answer\.[^]*The second answer\./)
  })

  it('gives the answer of the person to the reviewers as a decision', async () => {
    const reviews: string[] = []
    const implementations: string[] = []
    const { run } = await startedRun({
      generate: async (request) => {
        if (isReviewer(request.agentId)) reviews.push(request.prompt)
        if (request.agentId !== 'implementer') return await helpfulModel(request)
        implementations.push(request.prompt)
        return implementations.length === 1
          ? generated({ ...finishedWork, outcome: 'blocked', blockedReason: 'Which port?' })
          : generated(finishedWork)
      },
    })

    await run.resume({ resumeData: { kind: 'answer', answer: 'The existing one.' } })

    expect(reviews[0]).toContain('Question: Which port?\nAnswer: The existing one.')
  })

  it('carries on from the same worktree when the person continues a stopped run', async () => {
    const implementations: string[] = []
    const { run, started } = await startedRun({
      generate: async (request) => {
        if (request.agentId !== 'implementer') return await helpfulModel(request)
        implementations.push(request.prompt)
        return implementations.length === 1 ? stoppedBecause('aborted') : generated(finishedWork)
      },
    })
    expect(started).toStrictEqual(suspended('implement', { kind: 'stopped' }))

    const finished = await run.resume({ resumeData: { kind: 'continue' } })

    expect(finished).toStrictEqual(succeeded({ readyForHuman: true }))
  })
})
