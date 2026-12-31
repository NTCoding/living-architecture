import { describe, expect, it } from 'vitest'
import {
  factoryIn,
  helpfulModel,
  proposalsFor,
  resolutionsFor,
  reviewInput,
  startInput,
  startedIn,
  startedOnPullRequest,
  startedReview,
  startedRun,
} from './__fixtures__/build-workflow-test-fixtures'
import type { World } from './__fixtures__/build-workflow-test-fixtures'
import {
  committedWork,
  dirtyWork,
  finishedWork,
  generated,
  plan,
  stoppedBecause,
} from './__fixtures__/agent-test-fixtures'
import { StubFailure } from './__fixtures__/command-test-fixtures'
import {
  codeRabbitReview,
  conversation,
  reviewThread,
  submittedReview,
  writtenComment,
} from './__fixtures__/conversation-test-fixtures'

const finding = {
  file: 'src/order.ts',
  line: 12,
  rule: 'SD-005',
  summary: 'A domain decision sits in the adapter.',
}

const knownFinding = {
  ...finding,
  reviewer: 'code-review',
  source: 'agent',
  headline: finding.summary,
  commentId: 501,
  threadId: null,
  url: '',
  inThread: true,
}

const REVIEWERS = ['architecture-review', 'code-review', 'bug-scanner', 'task-check']

class NoGuidanceInWorktree extends Error {}

function isReviewer(agentId: string): boolean {
  return REVIEWERS.includes(agentId)
}

function suspended(step: string, payload: Readonly<Record<string, unknown>>): unknown {
  return expect.objectContaining({
    status: 'suspended',
    steps: expect.objectContaining({
      [step]: expect.objectContaining({ suspendPayload: expect.objectContaining(payload) }),
    }),
  })
}

function succeeded(result: Readonly<Record<string, unknown>>): unknown {
  return expect.objectContaining({
    status: 'success',
    result: expect.objectContaining(result),
  })
}

function failed(message: string): unknown {
  return expect.objectContaining({
    status: 'failed',
    error: expect.objectContaining({ message: expect.stringContaining(message) }),
  })
}

/** A world that writes down what the run posts, in the order it posts it. */
function recordedWorld() {
  const written: string[] = []
  const world = {
    commentOnIssue: async (request) => {
      written.push(`issue: ${request.body}`)
      return { commentId: 7000, createdAt: '2026-10-18T10:00:00Z' }
    },
    commentOnPullRequest: async (request) => {
      written.push(`pull request: ${request.body}`)
      return { commentId: 7001 }
    },
    replyToReviewComment: async (request) => {
      written.push(`reply to ${String(request.commentId)}: ${request.body}`)
    },
    resolveReviewThread: async ({ threadId }) => {
      written.push(`resolved ${threadId}`)
    },
    replacePullRequestBody: async ({ body }) => {
      written.push(`body: ${body}`)
    },
    pushBranch: async () => {
      written.push('pushed')
    },
  } satisfies Partial<World>
  return { written, world }
}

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
    const output = { state: reviewInput(), verdicts: [], findings: [] }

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
    }

    expect(await scoresOf('review-cycle', 'code-review-quality', output)).toStrictEqual([0.5])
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

describe('the reviews in a cycle', () => {
  async function reviewersAskedWith(input: Readonly<Record<string, unknown>>) {
    const asked: string[] = []
    await startedReview(
      {
        generate: async (request) => {
          if (isReviewer(request.agentId)) asked.push(request.agentId)
          return await helpfulModel(request)
        },
      },
      input,
    )
    return asked
  }

  it('leave out a reviewer that already approved', async () => {
    expect(
      await reviewersAskedWith({ reviewerStatuses: { 'architecture-review': 'APPROVED' } }),
    ).toStrictEqual(['code-review', 'bug-scanner', 'task-check'])
  })

  it('leave out a reviewer that nobody chose', async () => {
    expect(await reviewersAskedWith({ reviewers: ['code-review'] })).toStrictEqual(['code-review'])
  })

  it('show the reviewer the pull request with its issue and the decisions', async () => {
    const prompts: string[] = []
    await startedReview(
      {
        generate: async (request) => {
          if (request.agentId === 'task-check') prompts.push(request.prompt)
          return await helpfulModel(request)
        },
      },
      { decisions: ['A person approved the plan.'] },
    )

    expect(prompts).toStrictEqual([
      expect.stringMatching(
        /feat\(factory\): add a review cycle[^]*The problem\.[^]*A person approved the plan\./,
      ),
    ])
  })

  it('show only the changes since the commit that was reviewed before', async () => {
    const asked: unknown[] = []
    await startedReview(
      {
        readPullRequestDiff: async ({ since }) => {
          asked.push(since)
          return { diff: 'diff' }
        },
      },
      { reviewers: ['code-review'], reviewedSha: 'aaa111' },
    )

    expect(asked).toStrictEqual(['aaa111'])
  })

  it('fail the run when a reviewer does not return a verdict', async () => {
    const { started } = await startedRun({
      generate: async (request) =>
        isReviewer(request.agentId) ? generated('prose') : await helpfulModel(request),
    })

    expect(started).toStrictEqual(failed('did not return the expected data'))
  })
})

describe('a review cycle', () => {
  const openFeedback: World['generate'] = async (request) =>
    isReviewer(request.agentId)
      ? generated({ status: 'OPEN_FEEDBACK', findings: [finding] })
      : await helpfulModel(request)

  it('approves the change when nobody has a finding', async () => {
    const { started } = await startedReview()

    expect(started).toStrictEqual(succeeded({ approved: true, cycleNumber: 1 }))
  })

  it('moves to the next one when a reviewer has a finding', async () => {
    const { started } = await startedReview({ generate: openFeedback })

    expect(started).toStrictEqual(succeeded({ approved: false, cycleNumber: 2 }))
  })

  it('remembers the commit that was reviewed', async () => {
    const { started } = await startedReview({
      generate: openFeedback,
      checkWorkCommitted: async () => ({
        clean: true,
        hasCommit: true,
        sha: 'bbb222',
        status: '',
        changedFiles: [],
      }),
    })

    expect(started).toStrictEqual(succeeded({ reviewedSha: '4d83240f6', commitSha: 'bbb222' }))
  })

  it('runs three times at most', async () => {
    const { started } = await startedRun({ generate: openFeedback })

    expect(started).toStrictEqual(
      succeeded({ cycleNumber: 3, limitReached: true, readyForHuman: true }),
    )
  })

  it('tells the reviewers of the next cycle how a finding was answered', async () => {
    const prompts: string[] = []
    await startedRun({
      generate: async (request) => {
        if (request.agentId === 'code-review') prompts.push(request.prompt)
        return await openFeedback(request)
      },
    })

    expect(prompts[1]).toContain('addressed: The port is used now.')
  })

  it('fails the run when the worktree has changes after the feedback', async () => {
    const { started } = await startedRun({
      checkWorkCommitted: async ({ from }) =>
        from === null
          ? { clean: true, hasCommit: true, sha: '4d83240f6', status: '', changedFiles: [] }
          : { ...dirtyWork, hasCommit: true },
    })

    expect(started).toStrictEqual(
      failed('The review cycle 1 stopped. The worktree still has changes:  M src/order.ts'),
    )
  })

  it('makes the run wait when it waits itself', async () => {
    const { started } = await startedRun({
      readConversation: async () => conversation({ threads: [reviewThread()] }),
      generate: async (request) =>
        request.prompt.startsWith('Here is the feedback')
          ? stoppedBecause('suspended', { question: 'Which port?' })
          : await helpfulModel(request),
    })

    expect(started).toStrictEqual(
      suspended('review-cycle', { kind: 'question', question: 'Which port?' }),
    )
  })

  it('finishes the run once the person answers', async () => {
    const feedback: string[] = []
    const { run } = await startedRun({
      readConversation: async () =>
        conversation({ threads: feedback.length < 2 ? [reviewThread()] : [] }),
      generate: async (request) => {
        if (!request.prompt.includes('Here is the feedback')) return await helpfulModel(request)
        feedback.push(request.prompt)
        return feedback.length === 1
          ? stoppedBecause('suspended', { question: 'Which port?' })
          : resolutionsFor(request.prompt)
      },
    })

    const finished = await run.resume({
      resumeData: { kind: 'answer', answer: 'The existing one.' },
    })

    expect(feedback[1]).toContain('You asked: Which port?\nThe person answered: The existing one.')
    expect(finished).toStrictEqual(succeeded({ readyForHuman: true }))
  })
})

describe('CodeRabbit in a review cycle', () => {
  const silent = async () => conversation({ reviews: [] })

  it('is asked for a review when it did not review', async () => {
    const { written, world } = recordedWorld()
    await startedReview({ ...world, readConversation: silent })

    expect(written[0]).toBe(
      'pull request: [dev-workflow-v3] @coderabbitai please review this pull request.',
    )
  })

  it('blocks the approval when it did not review', async () => {
    const { started } = await startedReview({ readConversation: silent })

    expect(started).toStrictEqual(succeeded({ approved: false, coderabbitStatus: 'not-reviewed' }))
  })

  it('does not fail the run when it never answers', async () => {
    const { written, world } = recordedWorld()
    const { started } = await startedRun({ ...world, readConversation: silent })

    expect(started).toStrictEqual(succeeded({ readyForHuman: true }))
    expect(written.at(-1)).toContain("CodeRabbit didn't review this pull request.")
  })

  it('blocks the approval when it is rate limited', async () => {
    const { started } = await startedReview({
      readConversation: async () =>
        conversation({
          reviews: [],
          comments: [
            writtenComment({ author: 'coderabbitai', isBot: true, body: 'Rate limit exceeded' }),
          ],
        }),
    })

    expect(started).toStrictEqual(succeeded({ approved: false, coderabbitStatus: 'rate-limited' }))
  })

  it('gives its change request to the implementer', async () => {
    const prompts: string[] = []
    await startedReview({
      readConversation: async () =>
        conversation({
          reviews: [codeRabbitReview({ state: 'CHANGES_REQUESTED', body: 'Move the client.' })],
        }),
      generate: async (request) => {
        prompts.push(request.prompt)
        return await helpfulModel(request)
      },
    })

    expect(prompts.at(-1)).toContain('[coderabbit] no rule Move the client.')
  })
})

describe('the feedback in a run without approvals', () => {
  const threadOfPerson = async () => conversation({ threads: [reviewThread()] })

  it('includes the open threads of people', async () => {
    const prompts: string[] = []
    await startedReview({
      readConversation: threadOfPerson,
      generate: async (request) => {
        prompts.push(request.prompt)
        return await helpfulModel(request)
      },
    })

    expect(prompts.at(-1)).toContain('src/order.ts:3 [octocat, a person] no rule Use the port.')
  })

  it('includes the changes that people request', async () => {
    const prompts: string[] = []
    await startedReview({
      readConversation: async () =>
        conversation({ reviews: [codeRabbitReview(), submittedReview()] }),
      generate: async (request) => {
        prompts.push(request.prompt)
        return await helpfulModel(request)
      },
    })

    expect(prompts.at(-1)).toContain('The whole approach needs a test.')
  })

  it('leaves out what a stranger wrote', async () => {
    const { started } = await startedReview({
      readConversation: async () =>
        conversation({
          threads: [reviewThread({ comments: [writtenComment({ association: 'NONE' })] })],
        }),
    })

    expect(started).toStrictEqual(succeeded({ approved: true }))
  })

  it('has its thread resolved after the reply', async () => {
    const { written, world } = recordedWorld()
    await startedReview({ ...world, readConversation: threadOfPerson })

    expect(written).toStrictEqual([
      'pushed',
      'reply to 4306: [dev-workflow-v3] [cycle 1] The port is used now.',
      'resolved PRRT_1',
    ])
  })

  it('gets no reply when GitHub does not have the commit', async () => {
    const { written, world } = recordedWorld()
    await startedReview({
      ...world,
      readConversation: threadOfPerson,
      requireCommitOnGithub: async () => {
        throw new StubFailure("The branch doesn't contain the commit.")
      },
    })

    expect(written).toStrictEqual(['pushed'])
  })

  it('is answered without a push when nothing was committed', async () => {
    const { written, world } = recordedWorld()
    await startedReview({
      ...world,
      readConversation: threadOfPerson,
      checkWorkCommitted: async () => ({ ...committedWork, hasCommit: false }),
      generate: async (request) =>
        request.prompt.startsWith('Here is the feedback')
          ? resolutionsFor(request.prompt, 'not-addressed')
          : await helpfulModel(request),
    })

    expect(written).toStrictEqual([
      'reply to 4306: [dev-workflow-v3] [cycle 1] The port is used now.',
    ])
  })

  it.each(['partly-addressed', 'not-addressed'])(
    'keeps its thread open when it is %s',
    async (outcome) => {
      const { written, world } = recordedWorld()
      await startedReview({
        ...world,
        readConversation: threadOfPerson,
        generate: async (request) =>
          request.prompt.startsWith('Here is the feedback')
            ? resolutionsFor(request.prompt, outcome)
            : await helpfulModel(request),
      })

      expect(written.filter((entry) => entry.startsWith('resolved'))).toStrictEqual([])
    },
  )

  it('keeps the review waiting when the reply of the person does not fit', async () => {
    const { run } = await startedReview({
      readConversation: threadOfPerson,
      generate: async (request) =>
        request.prompt.startsWith('Here is the feedback')
          ? stoppedBecause('suspended', { question: 'Which port?' })
          : await helpfulModel(request),
    })

    const again = await run.resume({ resumeData: { kind: 'approve' } })

    expect(again).toStrictEqual(suspended('address-feedback', { question: 'Which port?' }))
  })
})

describe('the approval of the responses to feedback', () => {
  const waitingFeedback = {
    readConversation: async () => conversation({ threads: [reviewThread()] }),
  }

  it('is asked before anything is posted', async () => {
    const { written, world } = recordedWorld()
    const { started } = await startedReview({ ...world, ...waitingFeedback }, { approvals: true })

    expect(started).toStrictEqual(suspended('wait-for-responses-approval', { kind: 'responses' }))
    expect(written).toStrictEqual([])
  })

  it('is not asked when there is no feedback', async () => {
    const { started } = await startedReview({}, { approvals: true })

    expect(started).toStrictEqual(succeeded({ approved: true }))
  })

  it('records the agreement before the change is pushed', async () => {
    const { written, world } = recordedWorld()
    const { run } = await startedReview({ ...world, ...waitingFeedback }, { approvals: true })

    await run.resume({ resumeData: { kind: 'approve' } })

    expect(written).toStrictEqual([
      'reply to 4306: [dev-workflow-v3] [cycle 1] Confirmed with user: The port replaces the client.',
      'pushed',
      'reply to 4306: [dev-workflow-v3] [cycle 1] Done as planned: The port is used now.',
      'resolved PRRT_1',
    ])
  })

  it('gives the implementer the approved responses', async () => {
    const prompts: string[] = []
    const { run } = await startedReview(
      {
        ...waitingFeedback,
        generate: async (request) => {
          prompts.push(request.prompt)
          return await helpfulModel(request)
        },
      },
      { approvals: true },
    )

    await run.resume({ resumeData: { kind: 'approve' } })

    expect(prompts.at(-1)).toContain('fix: The port replaces the client.')
  })

  it('finishes an approved rejection without a change', async () => {
    const { written, world } = recordedWorld()
    const { run } = await startedReview(
      {
        ...world,
        readConversation: async () =>
          conversation({
            threads: [
              reviewThread({ comments: [writtenComment({ author: 'coderabbitai', isBot: true })] }),
            ],
          }),
        generate: async (request) =>
          request.prompt.startsWith('Plan the responses')
            ? proposalsFor(request.prompt, 'reject')
            : await helpfulModel(request),
      },
      { approvals: true },
    )

    await run.resume({ resumeData: { kind: 'approve' } })

    expect(written).toStrictEqual([
      'reply to 4306: [dev-workflow-v3] [cycle 1] ❌ **Rejected**: The port replaces the client.',
      'resolved PRRT_1',
      'pushed',
    ])
  })

  it('is asked again after the person wants a change', async () => {
    const prompts: string[] = []
    const { run } = await startedReview(
      {
        ...waitingFeedback,
        generate: async (request) => {
          prompts.push(request.prompt)
          return await helpfulModel(request)
        },
      },
      { approvals: true },
    )

    const again = await run.resume({ resumeData: { kind: 'change', changes: 'Reject 1.' } })

    expect(prompts.at(-1)).toContain('<person>\nReject 1.\n</person>')
    expect(again).toStrictEqual(
      suspended('wait-for-responses-approval', { kind: 'responses', earlierWords: ['Reject 1.'] }),
    )
  })

  it('keeps waiting when the reply does not fit', async () => {
    const { run } = await startedReview(waitingFeedback, { approvals: true })

    const again = await run.resume({ resumeData: { kind: 'continue' } })

    expect(again).toStrictEqual(suspended('wait-for-responses-approval', { kind: 'responses' }))
  })

  it('waits for the implementer when it has a question about the change', async () => {
    const { run } = await startedReview(
      {
        ...waitingFeedback,
        generate: async (request) =>
          request.prompt.includes('Use another port.')
            ? stoppedBecause('suspended', { question: 'Which port?' })
            : await helpfulModel(request),
      },
      { approvals: true },
    )

    const asked = await run.resume({ resumeData: { kind: 'change', changes: 'Use another port.' } })

    expect(asked).toStrictEqual(
      suspended('wait-for-responses-approval', { kind: 'question', question: 'Which port?' }),
    )
  })

  it('plans the responses again with the answer to the question of the implementer', async () => {
    const plans: string[] = []
    const { run } = await startedReview(
      {
        ...waitingFeedback,
        generate: async (request) => {
          if (!request.prompt.startsWith('Plan the responses')) return await helpfulModel(request)
          plans.push(request.prompt)
          return plans.length === 2
            ? stoppedBecause('suspended', { question: 'Which port?' })
            : proposalsFor(request.prompt)
        },
      },
      { approvals: true },
    )
    await run.resume({ resumeData: { kind: 'change', changes: 'Use another port.' } })

    const again = await run.resume({ resumeData: { kind: 'answer', answer: 'The existing one.' } })

    expect(plans[2]).toContain('Question: Which port?\nAnswer: The existing one.')
    expect(again).toStrictEqual(suspended('wait-for-responses-approval', { kind: 'responses' }))
  })

  it('tells the reviewers of the next cycle what the person approved', async () => {
    const { run } = await startedReview(waitingFeedback, { approvals: true })

    const finished = await run.resume({ resumeData: { kind: 'approve' } })

    expect(finished).toStrictEqual(
      succeeded({
        decisions: [
          'A person approved this response. src/order.ts:3 [octocat] Use the port.\n  fix: The port replaces the client.',
        ],
      }),
    )
  })

  it('records an approved scope change in the pull request', async () => {
    const { written, world } = recordedWorld()
    const { run } = await startedReview(
      {
        ...world,
        ...waitingFeedback,
        generate: async (request) =>
          request.prompt.startsWith('Plan the responses')
            ? generated({
                responses: [
                  {
                    commentId: 4306,
                    action: 'fix',
                    response: 'The port replaces the client.',
                    scopeChange: 'The client is deleted too.',
                  },
                ],
              })
            : await helpfulModel(request),
      },
      { approvals: true },
    )

    await run.resume({ resumeData: { kind: 'approve' } })

    expect(written).toContainEqual(
      expect.stringMatching(/^body: [^]*Approved scope amendment[^]*The client is deleted too\./),
    )
  })

  describe('when the implementer cannot plan the responses', () => {
    const askingImplementer = (plans: string[]): Partial<World> => ({
      ...waitingFeedback,
      generate: async (request) => {
        if (!request.prompt.startsWith('Plan the responses')) return await helpfulModel(request)
        plans.push(request.prompt)
        return plans.length === 1
          ? stoppedBecause('suspended', { question: 'Which port?' })
          : proposalsFor(request.prompt)
      },
    })

    it('waits for an answer', async () => {
      const { started } = await startedReview(askingImplementer([]), { approvals: true })

      expect(started).toStrictEqual(suspended('plan-responses', { question: 'Which port?' }))
    })

    it('plans them with the answer', async () => {
      const plans: string[] = []
      const { run } = await startedReview(askingImplementer(plans), { approvals: true })

      await run.resume({ resumeData: { kind: 'answer', answer: 'The existing one.' } })

      expect(plans[1]).toContain('Question: Which port?\nAnswer: The existing one.')
    })

    it('keeps waiting when the reply does not fit', async () => {
      const { run } = await startedReview(askingImplementer([]), { approvals: true })

      const again = await run.resume({ resumeData: { kind: 'approve' } })

      expect(again).toStrictEqual(suspended('plan-responses', { question: 'Which port?' }))
    })
  })
})

describe('the work on known findings', () => {
  it('is skipped for a finding that has no resolution', async () => {
    const { written, world } = recordedWorld()
    await startedReview(
      {
        ...world,
        generate: async (request) =>
          request.prompt.startsWith('Here is the feedback')
            ? generated({
                resolutions: [
                  { commentId: 501, outcome: 'addressed', response: 'Moved it.' },
                  { commentId: 999, outcome: 'addressed', response: 'Not a finding.' },
                ],
              })
            : await helpfulModel(request),
      },
      { findings: [knownFinding] },
    )

    expect(written).toStrictEqual(['pushed'])
  })
})

describe('the review of a pull request without a run', () => {
  it('posts who reviews before the verdicts', async () => {
    const { written, world } = recordedWorld()
    await startedOnPullRequest('review-pull-request', world)

    expect(written).toStrictEqual([
      expect.stringContaining('Agents started:\n- architecture-review'),
      expect.stringContaining('- task-check: APPROVED'),
    ])
  })

  it('leaves out task-check when no issue is linked', async () => {
    const { started } = await startedOnPullRequest('review-pull-request', {
      openPullRequestForReview: async () => ({
        worktreePath: '/worktrees/pull-request-549',
        branch: 'a-branch',
        commitSha: '4d83240f6',
        title: 'chore: update a dependency',
        body: '',
        url: 'https://github.test/pull/549',
        linkedIssues: [],
      }),
    })

    expect(started).toStrictEqual(
      succeeded({ reviewers: ['architecture-review', 'code-review', 'bug-scanner'] }),
    )
  })

  it('changes nothing in the branch', async () => {
    const { written, world } = recordedWorld()
    await startedOnPullRequest('review-pull-request', {
      ...world,
      generate: async (request) =>
        generated({
          status: 'OPEN_FEEDBACK',
          findings: [{ ...finding, summary: request.agentId }],
        }),
    })

    expect(written).not.toContain('pushed')
  })

  it('shows the reviewers what was decided in the threads', async () => {
    const prompts: string[] = []
    await startedOnPullRequest('review-pull-request', {
      readConversation: async () =>
        conversation({
          threads: [
            reviewThread({
              isResolved: true,
              comments: [
                writtenComment(),
                writtenComment({
                  id: 4307,
                  body: '[dev-workflow-v3] [cycle 1] ❌ **Rejected**: The client is shared.',
                }),
              ],
            }),
          ],
        }),
      generate: async (request) => {
        prompts.push(request.prompt)
        return await helpfulModel(request)
      },
    })

    expect(prompts[0]).toContain('The client is shared.')
  })

  it('records why it failed', async () => {
    const recorded: unknown[] = []
    await startedOnPullRequest('review-pull-request', {
      generate: async () => generated('prose'),
      recordRunOutcome: async ({ workflowId, status }) => {
        recorded.push({ workflowId, status })
      },
    })

    expect(recorded).toContainEqual({ workflowId: 'review-pull-request', status: 'failed' })
  })
})

describe('the feedback on a pull request without a run', () => {
  it('is addressed before the thread is resolved', async () => {
    const { written, world } = recordedWorld()
    await startedOnPullRequest('address-pull-request-feedback', {
      ...world,
      readConversation: async () => conversation({ threads: [reviewThread()] }),
    })

    expect(written).toStrictEqual([
      'pushed',
      'reply to 4306: [dev-workflow-v3] [cycle 1] The port is used now.',
      'resolved PRRT_1',
    ])
  })

  it('waits for the approval of the responses', async () => {
    const { started } = await startedOnPullRequest(
      'address-pull-request-feedback',
      { readConversation: async () => conversation({ threads: [reviewThread()] }) },
      { approvals: true },
    )

    expect(started).toStrictEqual(suspended('wait-for-responses-approval', { kind: 'responses' }))
  })

  it('is not planned again when a person already agreed to the response', async () => {
    const { written, world } = recordedWorld()
    await startedOnPullRequest(
      'address-pull-request-feedback',
      {
        ...world,
        readConversation: async () =>
          conversation({
            threads: [
              reviewThread({
                comments: [
                  writtenComment(),
                  writtenComment({
                    id: 4307,
                    body: '[main-agent] Confirmed with user: The port is missing.',
                  }),
                ],
              }),
            ],
          }),
      },
      { approvals: true },
    )

    expect(written).toStrictEqual([
      'pushed',
      'reply to 4306: [dev-workflow-v3] [cycle 1] Done as planned: The port is used now.',
      'resolved PRRT_1',
    ])
  })

  it('reports what is still open at the end', async () => {
    const { started } = await startedOnPullRequest('address-pull-request-feedback', {
      readConversation: async () =>
        conversation({ threads: [reviewThread()], reviews: [submittedReview()] }),
    })

    expect(started).toStrictEqual(
      succeeded({
        openThreads: [
          'src/order.ts:3 [octocat] Use the port. https://github.test/pull/549#discussion_r4306',
        ],
        changesRequestedBy: ['octocat'],
      }),
    )
  })
})
