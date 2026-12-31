import type { CommandOutput } from '../../process/run-command'

type Overrides = Readonly<Record<string, unknown>>

export function answered(value: unknown): CommandOutput {
  return { stdout: JSON.stringify(value), stderr: '', exitCode: 0 }
}

export function connectionPages(...pages: readonly (readonly unknown[])[]): CommandOutput {
  return answered(
    pages.map((nodes) => ({ data: { repository: { pullRequest: { items: { nodes } } } } })),
  )
}

export function commentNode(overrides: Overrides = {}): Overrides {
  return {
    fullDatabaseId: '4364662115',
    author: { __typename: 'User', login: 'octocat' },
    authorAssociation: 'OWNER',
    viewerDidAuthor: true,
    body: 'Please rename this.',
    url: 'https://github.test/pull/600#discussion_r4364662115',
    createdAt: '2026-01-01T10:00:00Z',
    ...overrides,
  }
}

export function threadNode(overrides: Overrides = {}): Overrides {
  return {
    id: 'PRRT_1',
    isResolved: false,
    isOutdated: false,
    path: 'src/order.ts',
    line: 12,
    comments: { nodes: [commentNode()], pageInfo: { hasNextPage: false } },
    ...overrides,
  }
}

export const writtenComment = {
  id: 4364662115,
  author: 'octocat',
  isBot: false,
  association: 'OWNER',
  writtenByThisAccount: true,
  body: 'Please rename this.',
  url: 'https://github.test/pull/600#discussion_r4364662115',
  writtenAt: '2026-01-01T10:00:00Z',
}

export const pullRequestDetails = {
  number: 600,
  title: 'feat(orders): guard the empty list',
  body: '## Description',
  url: 'https://github.test/pull/600',
  state: 'OPEN',
  headRefName: 'issue-455-guard',
  headRefOid: 'sha-1',
  baseRefName: 'main',
  isCrossRepository: false,
}
