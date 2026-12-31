import { describe, expect, it } from 'vitest'
import { DraftPullRequest } from './draft-pull-request'
import {
  agentThatAnswers,
  agentThatWaits,
  pullRequestDraft,
} from './__fixtures__/agent-test-fixtures'
import { agentWork } from './__fixtures__/feedback-test-fixtures'

const work = {
  ...agentWork,
  issueNumber: 455,
  issueTitle: 'Add a review cycle',
  issueBody: 'The factory has no review cycle.',
  changedFiles: ['src/order.ts', 'src/order.spec.ts'],
  commitSha: '4d83240f6',
  scopeChanges: [],
}

async function drafted(overrides: Partial<Parameters<DraftPullRequest['execute']>[0]> = {}) {
  const { runAgent } = agentThatAnswers(pullRequestDraft)
  return await new DraftPullRequest(runAgent).execute({ ...work, ...overrides })
}

describe('DraftPullRequest', () => {
  it('writes the title as a conventional commit', async () => {
    expect((await drafted()).title).toBe('feat(factory): add a review cycle')
  })

  it.each([
    ['a subject that is too long', { subject: `add ${'nine more '.repeat(20)}` }],
    ['a scope with a space', { commitScope: 'review cycle' }],
    ['an unknown commit type', { commitType: 'feature' }],
    ['no subject', { subject: '' }],
  ])('accepts a draft with %s', async (_what, mistake) => {
    const { runAgent } = agentThatAnswers({ ...pullRequestDraft, ...mistake })

    expect((await new DraftPullRequest(runAgent).execute(work)).title).toMatch(
      /^(feat|chore)\([a-z-]+\): [a-z][^]{1,84}$/,
    )
  })

  it('links the issue', async () => {
    expect((await drafted()).body).toContain('## Linked Issue\n\nCloses #455')
  })

  it('writes every section of the template', async () => {
    const headings = (await drafted()).body.match(/^## .+$/gm)

    expect(headings).toStrictEqual([
      '## Description',
      '## Linked Issue',
      '## What Problem Does This PR Solve?',
      '## Acceptance Criteria',
      '## Key Changes',
      '## Notable Architectural Changes / Impact',
      '## Validation',
      '## Notes',
    ])
  })

  it('records the approved scope changes', async () => {
    const { body } = await drafted({ scopeChanges: ['The adapter stays.'] })

    expect(body).toMatch(/## Approved scope amendment[^]*The adapter stays\./)
  })

  it('shows the writer the changed files', async () => {
    const { runAgent, asked } = agentThatAnswers(pullRequestDraft)

    await new DraftPullRequest(runAgent).execute(work)

    expect(asked[0]?.prompt).toContain('- src/order.ts\n- src/order.spec.ts')
  })

  it('fails when the writer stops before its draft', async () => {
    await expect(new DraftPullRequest(agentThatWaits).execute(work)).rejects.toThrow(
      'The pull request writer stopped before it returned a draft.',
    )
  })
})
