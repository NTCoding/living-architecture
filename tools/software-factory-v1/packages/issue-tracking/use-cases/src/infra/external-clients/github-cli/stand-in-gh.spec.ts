import { describe, expect, it } from 'vitest'
import { createCanonicalIssueFixtures } from '../../../features/issue-tracking/data-access/issue-tracking/canonical-issue-fixtures'
import { GitHubCliFilesClient } from './github-cli-files-client'
import { StandInGh, type StandInGhRecords } from './stand-in-gh'

function sandboxGh(): StandInGh {
  return StandInGh.fromRecords(createCanonicalIssueFixtures())
}

async function numbersPrintedBy(gh: StandInGh, args: readonly string[]): Promise<unknown> {
  const { stdout } = await gh.runGhCommand(args)
  const records: readonly { readonly number: number }[] = JSON.parse(stdout)
  return records.map((record) => record.number)
}

describe('StandInGh', () => {
  it('lists the issues of the milestone it is asked for', async () => {
    expect(
      await numbersPrintedBy(sandboxGh(), [
        'issue',
        'list',
        '--milestone',
        'pr-architecture-diff-summaries',
      ]),
    ).toStrictEqual([425])
  })

  it('lists the open issues when it is asked for no milestone', async () => {
    const numbers = await numbersPrintedBy(sandboxGh(), ['issue', 'list', '--state', 'open'])

    expect(numbers).toContain(419)
    expect(numbers).not.toContain(405)
  })

  it('assigns an issue', async () => {
    const gh = sandboxGh()

    await gh.runGhCommand(['issue', 'edit', '419', '--add-assignee', '@me'])

    const { stdout } = await gh.runGhCommand(['issue', 'view', '419'])
    expect(JSON.parse(stdout)).toMatchObject({ assignees: [{ login: 'you' }] })
  })

  it('assigns no issue that it does not have', async () => {
    const answer = await sandboxGh().runGhCommand([
      'issue',
      'edit',
      '9000',
      '--add-assignee',
      '@me',
    ])

    expect(answer).toStrictEqual({ exitCode: 1, stdout: '', stderr: 'no issue 9000' })
  })

  it('fails for an issue it does not have', async () => {
    expect(await sandboxGh().runGhCommand(['issue', 'view', '9000'])).toStrictEqual({
      exitCode: 1,
      stdout: '',
      stderr: 'no issue 9000',
    })
  })

  it.each([
    { state: 'open', numbers: [431, 429, 433] },
    { state: 'all', numbers: [406, 431, 429, 433] },
  ])('lists $state pull requests', async ({ state, numbers }) => {
    expect(await numbersPrintedBy(sandboxGh(), ['pr', 'list', '--state', state])).toStrictEqual(
      numbers,
    )
  })

  it('stamps a new issue with the moment it was opened', async () => {
    const held: { records: StandInGhRecords } = { records: createCanonicalIssueFixtures() }
    const gh = new StandInGh(
      {
        read: () => held.records,
        write: (records) => {
          held.records = records
        },
      },
      () => new Date('2026-12-31T10:00:00.000Z'),
    )

    await gh.runGhCommand([
      'issue',
      'create',
      '--title',
      'Store role facts',
      '--body',
      '## Problem',
      '--milestone',
      'role-check-incremental-cache',
    ])

    expect(held.records.issues.at(-1)).toStrictEqual({
      number: 517,
      title: 'Store role facts',
      body: '## Problem',
      state: 'OPEN',
      url: 'https://github.com/living-architecture/living-architecture/issues/517',
      labels: [],
      assignees: [],
      milestone: { title: 'role-check-incremental-cache' },
      updatedAt: '2026-12-31T10:00:00.000Z',
    })
  })

  it.each([
    { missing: 'milestone', args: ['--milestone', 'nobody-planned-this'] },
    { missing: 'milestone flag', args: [] },
    {
      missing: 'label',
      args: ['--milestone', 'role-check-incremental-cache', '--label', 'nobody-made-this'],
    },
  ])('refuses an issue whose $missing does not exist, as gh does', async ({ args }) => {
    const output = await sandboxGh().runGhCommand(['issue', 'create', '--title', 'x', ...args])

    expect(output.exitCode).toBe(1)
    expect(output.stderr).toContain('not found')
  })

  it('fails to close a milestone it does not have', async () => {
    const closing = [
      'api',
      '-X',
      'PATCH',
      'repos/{owner}/{repo}/milestones/9000',
      '-f',
      'state=closed',
    ]

    expect((await sandboxGh().runGhCommand(closing)).stderr).toBe('no milestone 9000')
  })

  it('fails for a command the factory does not run', async () => {
    const output = await sandboxGh().runGhCommand(['repo', 'delete'])

    expect(output.stderr).toBe('the stand-in for gh does not know "gh repo delete"')
  })
})

describe('StandInGh with a branch', () => {
  it('refuses a commit on a branch that has moved', async () => {
    const github = new GitHubCliFilesClient(sandboxGh())
    await github.createBranch('plan/invoice-export/1')

    await expect(
      github.commitFiles({
        branch: 'plan/invoice-export/1',
        expectedHead: 'another-commit',
        headline: 'docs: add a plan',
        written: [],
        removed: [],
      }),
    ).rejects.toThrow('Expected branch to point to another commit.')
  })
})
