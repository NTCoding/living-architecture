import { describe, expect, it } from 'vitest'
import { ReviewChange } from './review-change'
import { agentThatAnswers, agentThatWaits } from './__fixtures__/agent-test-fixtures'
import { agentWork } from './__fixtures__/feedback-test-fixtures'

const work = {
  ...agentWork,
  subject: 'issue-455',
  reviewer: 'task-check',
  pullRequestNumber: 549,
  pullRequestTitle: 'feat(orders): guard the empty list',
  pullRequestBody: '## Description',
  linkedIssues: [{ number: 455, title: 'Guard the empty list', body: 'An empty list crashes.' }],
  decisions: ['A person approved the plan.'],
  raisedFindingsBefore: false,
  diff: 'diff --git a/x b/x',
  changesSince: null,
}

const approval = { status: 'APPROVED', findings: [] }

async function promptFor(overrides: Partial<typeof work> & { readonly changesSince?: null }) {
  const { runAgent, asked } = agentThatAnswers(approval)
  await new ReviewChange(runAgent).execute({ ...work, ...overrides })
  return asked[0]?.prompt
}

describe('ReviewChange', () => {
  it('returns the verdict of the reviewer', async () => {
    const { runAgent } = agentThatAnswers(approval)

    expect(await new ReviewChange(runAgent).execute(work)).toStrictEqual(approval)
  })

  it('asks the reviewer by its name', async () => {
    const { runAgent, asked } = agentThatAnswers(approval)

    await new ReviewChange(runAgent).execute(work)

    expect(asked[0]?.agentId).toBe('task-check')
  })

  it('shows the reviewer the pull request', async () => {
    expect(await promptFor({})).toContain(
      '<pull-request title="feat(orders): guard the empty list">\n## Description\n</pull-request>',
    )
  })

  it('shows the reviewer the linked issue', async () => {
    expect(await promptFor({})).toContain(
      '<linked-issue number="455" title="Guard the empty list">\nAn empty list crashes.\n</linked-issue>',
    )
  })

  it('tells the reviewer when no issue is linked', async () => {
    expect(await promptFor({ linkedIssues: [] })).toContain(
      'No issue is linked to this pull request.',
    )
  })

  it.each([
    [['A person approved the plan.'], '<decision>\nA person approved the plan.\n</decision>'],
    [[], 'No decisions were made yet.'],
  ])('shows the reviewer the decisions %j', async (decisions, expected) => {
    expect(await promptFor({ decisions })).toContain(expected)
  })

  it.each([
    [false, 'This is your first review of this change.'],
    [true, 'You raised findings before. Say whether they are fixed.'],
  ])('tells the reviewer whether it raised findings: %s', async (raisedFindingsBefore, text) => {
    expect(await promptFor({ raisedFindingsBefore })).toContain(text)
  })

  it.each([
    [null, 'Diff of the whole pull request:\ndiff --git a/x b/x'],
    ['aaa111', 'The changes since commit aaa111, which was reviewed before.'],
  ])('tells the reviewer what the diff since %s shows', async (changesSince, expected) => {
    const { runAgent, asked } = agentThatAnswers(approval)

    await new ReviewChange(runAgent).execute({ ...work, changesSince })

    expect(asked[0]?.prompt).toContain(expected)
  })

  it('fails when the reviewer stops before its verdict', async () => {
    await expect(new ReviewChange(agentThatWaits).execute(work)).rejects.toThrow(
      'The task-check stopped before it returned a verdict.',
    )
  })
})
