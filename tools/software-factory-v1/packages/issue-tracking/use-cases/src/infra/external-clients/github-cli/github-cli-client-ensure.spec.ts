import { describe, expect, it } from 'vitest'
import { GitHubCliClient } from './github-cli-client'
import type { GitHubCommandOutput, GitHubCommandRunner } from './github-command'
import { StandInGh, type StandInGhRecords } from './stand-in-gh'

const EMPTY: StandInGhRecords = {
  issues: [],
  pullRequests: [],
  milestones: [],
  closedMilestones: [],
  branches: [],
  labels: [],
}
const FOUNDATION: StandInGhRecords = {
  ...EMPTY,
  milestones: ['role-cache'],
  labels: ['prd:role-cache'],
}
const STORE_ISSUE = {
  title: 'Store role facts',
  body: '**Milestone:** Role cache — M1 (D1.1)\n\n## Problem',
  identifyingLine: '**Milestone:** Role cache — M1 (D1.1)',
  milestoneTitle: 'role-cache',
  labels: ['prd:role-cache'],
}
const UNKNOWN_SHAPE = {
  name: 'GitHubCliUnavailableError',
  message: expect.stringContaining('returned a shape this app does not understand'),
}
const LABEL = { name: 'prd:role-cache', description: 'Tasks for role-cache', color: '5319e7' }

function recorded(gh: GitHubCommandRunner): {
  readonly client: GitHubCliClient
  readonly created: () => readonly string[]
} {
  const calls: (readonly string[])[] = []
  return {
    client: new GitHubCliClient({
      runGhCommand: async (args): Promise<GitHubCommandOutput> => {
        calls.push(args)
        return gh.runGhCommand(args)
      },
    }),
    created: () =>
      calls
        .map((args) => args.join(' '))
        .filter((command) => /^(?:api -X|label create|issue create)/u.test(command)),
  }
}

function clientReading(stdout: string): GitHubCliClient {
  return new GitHubCliClient({
    runGhCommand: async () => ({ exitCode: 0, stdout, stderr: '' }),
  })
}

describe('GitHubCliClient.requireWriteAccess', () => {
  it('creates nothing when it checks the permission of a person who may write', async () => {
    const { client, created } = recorded(StandInGh.fromRecords(EMPTY))

    await client.requireWriteAccess()

    expect(created()).toStrictEqual([])
  })

  it.each(['ADMIN', 'MAINTAIN', 'WRITE'])('accepts the permission %s', async (permission) => {
    await expect(clientReading(`${permission}\n`).requireWriteAccess()).resolves.toBeUndefined()
  })

  it.each(['TRIAGE', 'READ', ''])('refuses the permission "%s"', async (permission) => {
    await expect(clientReading(`${permission}\n`).requireWriteAccess()).rejects.toMatchObject({
      name: 'GitHubCliUnavailableError',
      message: expect.stringContaining(`Its permission is '${permission}'.`),
    })
  })
})

describe('GitHubCliClient.ensureMilestone', () => {
  it('creates a milestone the repository does not have', async () => {
    const { client, created } = recorded(StandInGh.fromRecords(EMPTY))

    await client.ensureMilestone('role-cache')

    expect(created()).toStrictEqual([
      'api -X POST repos/{owner}/{repo}/milestones -f title=role-cache',
    ])
  })

  it('throws an error with the path of the request that GitHub refused', async () => {
    const client = new GitHubCliClient({
      runGhCommand: async (args) =>
        args.includes('POST')
          ? { exitCode: 1, stdout: '', stderr: 'gh: Forbidden (HTTP 403)' }
          : { exitCode: 0, stdout: '', stderr: '' },
    })

    await expect(client.ensureMilestone('role-cache')).rejects.toThrow(
      "'gh api -X POST repos/{owner}/{repo}/milestones -f title=role-cache' exited with 1",
    )
  })

  it('keeps the milestone the repository already has', async () => {
    const { client, created } = recorded(StandInGh.fromRecords(FOUNDATION))

    await client.ensureMilestone('role-cache')

    expect(created()).toStrictEqual([])
  })
})

describe('GitHubCliClient.closeMilestone', () => {
  it('closes the milestone by its number', async () => {
    const { client, created } = recorded(
      StandInGh.fromRecords({ ...EMPTY, milestones: ['eclair-filters', 'role-cache'] }),
    )

    await client.closeMilestone('role-cache')

    expect(created()).toStrictEqual([
      'api -X PATCH repos/{owner}/{repo}/milestones/2 -f state=closed',
    ])
  })

  it('closes nothing in a repository without the milestone', async () => {
    const { client, created } = recorded(StandInGh.fromRecords(EMPTY))

    await client.closeMilestone('role-cache')

    expect(created()).toStrictEqual([])
  })
})

describe('GitHubCliClient.ensureLabel', () => {
  it('creates a label the repository does not have', async () => {
    const { client, created } = recorded(StandInGh.fromRecords(EMPTY))

    await client.ensureLabel(LABEL)

    expect(created()).toStrictEqual([
      'label create prd:role-cache --description Tasks for role-cache --color 5319e7',
    ])
  })

  it('creates the label when the search only finds a longer one', async () => {
    const { client, created } = recorded(
      StandInGh.fromRecords({ ...EMPTY, labels: ['prd:role-cache-v2'] }),
    )

    await client.ensureLabel(LABEL)

    expect(created()).toHaveLength(1)
  })

  it('keeps the label the repository already has', async () => {
    const { client, created } = recorded(StandInGh.fromRecords(FOUNDATION))

    await client.ensureLabel(LABEL)

    expect(created()).toStrictEqual([])
  })

  it('throws GitHubCliUnavailableError when GitHub returns labels in an unknown shape', async () => {
    await expect(clientReading('[{"label":"x"}]').ensureLabel(LABEL)).rejects.toMatchObject(
      UNKNOWN_SHAPE,
    )
  })
})

describe('GitHubCliClient.ensureIssue', () => {
  it('opens the issue with its milestone and label', async () => {
    const { client } = recorded(StandInGh.fromRecords(FOUNDATION))

    const issue = await client.ensureIssue(STORE_ISSUE)

    expect(issue).toMatchObject({
      number: 1,
      title: 'Store role facts',
      milestone: { title: 'role-cache' },
      labels: [{ name: 'prd:role-cache' }],
    })
  })

  it('returns the issue it opened before, even when the title was written again', async () => {
    const { client, created } = recorded(StandInGh.fromRecords(FOUNDATION))
    const first = await client.ensureIssue(STORE_ISSUE)

    const second = await client.ensureIssue({ ...STORE_ISSUE, title: 'Keep role facts on disk' })

    expect(second.number).toBe(first.number)
    expect(created()).toHaveLength(1)
  })

  it('asks GitHub again rather than its cache before it opens an issue', async () => {
    const gh = StandInGh.fromRecords(FOUNDATION)
    const { client, created } = recorded(gh)
    await client.listIssuesByMilestone('role-cache')
    const openedElsewhere = await new GitHubCliClient(gh).ensureIssue(STORE_ISSUE)

    const issue = await client.ensureIssue(STORE_ISSUE)

    expect(issue.number).toBe(openedElsewhere.number)
    expect(created()).toStrictEqual([])
  })

  it('throws GitHubCliUnavailableError when GitHub returns issues in an unknown shape', async () => {
    await expect(
      clientReading('[{"number":"one"}]').ensureIssue(STORE_ISSUE),
    ).rejects.toMatchObject(UNKNOWN_SHAPE)
  })
})
