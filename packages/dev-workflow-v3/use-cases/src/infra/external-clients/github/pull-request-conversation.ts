import { z } from 'zod'
import type { CommandOutput, CommandRequest } from '../process/run-command'
import { ghOutput } from './github'

type RunCommand = (request: CommandRequest) => Promise<CommandOutput>

const PAGE_INFO = 'pageInfo { hasNextPage endCursor }'

const COMMENT_FIELDS =
  'fullDatabaseId author { __typename login } authorAssociation viewerDidAuthor body url'

const COMMENT_NODE_SCHEMA = z.object({
  fullDatabaseId: z.coerce.number().int().positive(),
  author: z.object({ __typename: z.string(), login: z.string() }).nullable(),
  authorAssociation: z.string(),
  viewerDidAuthor: z.boolean(),
  body: z.string(),
  url: z.string(),
})

const WRITTEN_COMMENT_SCHEMA = COMMENT_NODE_SCHEMA.extend({ createdAt: z.string() })

const REVIEW_NODE_SCHEMA = COMMENT_NODE_SCHEMA.extend({
  submittedAt: z.string().nullable(),
  state: z.enum(['APPROVED', 'CHANGES_REQUESTED', 'COMMENTED', 'DISMISSED', 'PENDING']),
  commit: z.object({ oid: z.string() }).nullable(),
})

const THREAD_NODE_SCHEMA = z.object({
  id: z.string(),
  isResolved: z.boolean(),
  isOutdated: z.boolean(),
  path: z.string().nullable(),
  line: z.number().int().positive().nullable(),
  comments: z.object({
    totalCount: z.number().int(),
    nodes: z.array(WRITTEN_COMMENT_SCHEMA),
  }),
})

const DETAILS_SCHEMA = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  body: z.string(),
  url: z.string(),
  state: z.enum(['OPEN', 'CLOSED', 'MERGED']),
  headRefName: z.string(),
  headRefOid: z.string(),
  baseRefName: z.string(),
  isCrossRepository: z.boolean(),
})

const LINKED_ISSUE_SCHEMA = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  body: z.string(),
})

/** @riviere-role external-client-model */
export interface GithubWrittenComment {
  readonly id: number
  readonly author: string | null
  readonly isBot: boolean
  readonly association: string
  readonly writtenByThisAccount: boolean
  readonly body: string
  readonly url: string
  readonly writtenAt: string
}

/** @riviere-role external-client-model */
export interface GithubReviewThread {
  readonly id: string
  readonly isResolved: boolean
  readonly isOutdated: boolean
  readonly path: string | null
  readonly line: number | null
  readonly comments: readonly GithubWrittenComment[]
}

/** @riviere-role external-client-model */
export interface GithubPullRequestConversation {
  readonly threads: readonly GithubReviewThread[]
  readonly reviews: readonly {
    readonly state: string
    readonly commitSha: string | null
    readonly comment: GithubWrittenComment
  }[]
  readonly comments: readonly GithubWrittenComment[]
}

/** @riviere-role external-client-model */
export interface GithubPullRequestDetails {
  readonly number: number
  readonly title: string
  readonly body: string
  readonly url: string
  readonly isOpen: boolean
  readonly headBranch: string
  readonly headSha: string
  readonly baseBranch: string
  readonly isFromFork: boolean
  readonly linkedIssues: readonly {
    readonly number: number
    readonly title: string
    readonly body: string
  }[]
}

type Connection = {
  readonly workingDirectory: string
  readonly pullRequestNumber: number
}

/** @riviere-role external-client-service */
export async function readGithubPullRequestDetails(
  runCommand: RunCommand,
  request: Connection,
): Promise<GithubPullRequestDetails> {
  const output = await ghOutput(runCommand, {
    workingDirectory: request.workingDirectory,
    arguments: [
      'pr',
      'view',
      String(request.pullRequestNumber),
      '--json',
      Object.keys(DETAILS_SCHEMA.shape).join(','),
    ],
  })
  const details = DETAILS_SCHEMA.parse(JSON.parse(output))
  return {
    number: details.number,
    title: details.title,
    body: details.body,
    url: details.url,
    isOpen: details.state === 'OPEN',
    headBranch: details.headRefName,
    headSha: details.headRefOid,
    baseBranch: details.baseRefName,
    isFromFork: details.isCrossRepository,
    linkedIssues: await readConnection(runCommand, request, {
      name: 'closingIssuesReferences',
      fields: 'number title body',
      schema: LINKED_ISSUE_SCHEMA,
    }),
  }
}

/** @riviere-role external-client-service */
export async function readGithubReviewThreads(
  runCommand: RunCommand,
  request: Connection,
): Promise<readonly GithubReviewThread[]> {
  const threads = await readConnection(runCommand, request, {
    name: 'reviewThreads',
    fields: `id isResolved isOutdated path line comments(first: 100) { totalCount nodes { ${COMMENT_FIELDS} createdAt } }`,
    schema: THREAD_NODE_SCHEMA,
  })
  return await Promise.all(
    threads.map(async (thread) => ({
      id: thread.id,
      isResolved: thread.isResolved,
      isOutdated: thread.isOutdated,
      path: thread.path,
      line: thread.line,
      comments: (thread.comments.totalCount > thread.comments.nodes.length
        ? await readEveryComment(runCommand, request, thread.id)
        : thread.comments.nodes
      ).map((comment) => toWrittenComment(comment, comment.createdAt)),
    })),
  )
}

/** @riviere-role external-client-service */
export async function readGithubPullRequestConversation(
  runCommand: RunCommand,
  request: Connection,
): Promise<GithubPullRequestConversation> {
  const reviews = await readConnection(runCommand, request, {
    name: 'reviews',
    fields: `${COMMENT_FIELDS} submittedAt state commit { oid }`,
    schema: REVIEW_NODE_SCHEMA,
  })
  const comments = await readConnection(runCommand, request, {
    name: 'comments',
    fields: `${COMMENT_FIELDS} createdAt`,
    schema: WRITTEN_COMMENT_SCHEMA,
  })
  return {
    threads: await readGithubReviewThreads(runCommand, request),
    reviews: reviews.map((review) => ({
      state: review.state,
      commitSha: review.commit?.oid ?? null,
      comment: toWrittenComment(review, review.submittedAt ?? 'not submitted'),
    })),
    comments: comments.map((comment) => toWrittenComment(comment, comment.createdAt)),
  }
}

/** @riviere-role external-client-service */
export async function resolveGithubReviewThread(
  runCommand: RunCommand,
  request: { readonly workingDirectory: string; readonly threadId: string },
): Promise<void> {
  await ghOutput(runCommand, {
    workingDirectory: request.workingDirectory,
    arguments: [
      'api',
      'graphql',
      '--raw-field',
      `threadId=${request.threadId}`,
      '--raw-field',
      'query=mutation($threadId: ID!) { resolveReviewThread(input: {threadId: $threadId}) { thread { id } } }',
    ],
  })
}

function toWrittenComment(
  comment: z.infer<typeof COMMENT_NODE_SCHEMA>,
  writtenAt: string,
): GithubWrittenComment {
  return {
    id: comment.fullDatabaseId,
    author: comment.author?.login ?? null,
    isBot: comment.author?.__typename === 'Bot',
    association: comment.authorAssociation,
    writtenByThisAccount: comment.viewerDidAuthor,
    body: comment.body,
    url: comment.url,
    writtenAt,
  }
}

function pagesOf<Schema extends z.ZodTypeAny>(connection: Schema) {
  return z.array(z.object({ data: connection }))
}

/**
 * Reads every page of one connection of the pull request. The fields may not ask for a pageInfo of
 * their own, because gh follows the first one that it finds in the answer.
 */
async function readConnection<Schema extends z.ZodTypeAny>(
  runCommand: RunCommand,
  request: Connection,
  connection: { readonly name: string; readonly fields: string; readonly schema: Schema },
): Promise<readonly z.infer<Schema>[]> {
  const output = await ghOutput(runCommand, {
    workingDirectory: request.workingDirectory,
    arguments: [
      'api',
      'graphql',
      '--paginate',
      '--slurp',
      '--field',
      'owner={owner}',
      '--field',
      'name={repo}',
      '--field',
      `number=${String(request.pullRequestNumber)}`,
      '--raw-field',
      `query=query($owner: String!, $name: String!, $number: Int!, $endCursor: String) { repository(owner: $owner, name: $name) { pullRequest(number: $number) { items: ${connection.name}(first: 100, after: $endCursor) { nodes { ${connection.fields} } ${PAGE_INFO} } } } }`,
    ],
  })
  const pages = pagesOf(
    z.object({
      repository: z.object({
        pullRequest: z.object({ items: z.object({ nodes: z.array(connection.schema) }) }),
      }),
    }),
  ).parse(JSON.parse(output))
  return pages.flatMap((page) => page.data.repository.pullRequest.items.nodes)
}

async function readEveryComment(
  runCommand: RunCommand,
  request: Connection,
  threadId: string,
): Promise<readonly z.infer<typeof WRITTEN_COMMENT_SCHEMA>[]> {
  const output = await ghOutput(runCommand, {
    workingDirectory: request.workingDirectory,
    arguments: [
      'api',
      'graphql',
      '--paginate',
      '--slurp',
      '--raw-field',
      `threadId=${threadId}`,
      '--raw-field',
      `query=query($threadId: ID!, $endCursor: String) { node(id: $threadId) { ... on PullRequestReviewThread { items: comments(first: 100, after: $endCursor) { nodes { ${COMMENT_FIELDS} createdAt } ${PAGE_INFO} } } } }`,
    ],
  })
  const pages = pagesOf(
    z.object({ node: z.object({ items: z.object({ nodes: z.array(WRITTEN_COMMENT_SCHEMA) }) }) }),
  ).parse(JSON.parse(output))
  return pages.flatMap((page) => page.data.node.items.nodes)
}
