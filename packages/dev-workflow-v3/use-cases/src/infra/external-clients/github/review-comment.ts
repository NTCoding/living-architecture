import { z } from 'zod'
import type { CommandOutput, CommandRequest } from '../process/run-command'
import { requireSuccess } from '../process/run-command'
import { ghOutput, toGithubCommand } from './github'

const OUTSIDE_THE_DIFF = /HTTP 422|Unprocessable Entity/

const CREATED_COMMENT_SCHEMA = z.object({ id: z.number().int().positive() })

const PULL_REQUEST_HEAD_SCHEMA = z.object({ headRefOid: z.string().trim().min(1) })

/** @riviere-role external-client-model */
export interface GithubReviewComment {
  readonly path: string
  readonly line: number
  readonly body: string
}

/**
 * Posts a comment on a line of the diff. Returns null when GitHub refuses the line, because it
 * only accepts lines that the diff shows.
 *
 * @riviere-role external-client-service
 */
export async function createGithubReviewComment(
  runCommand: (request: CommandRequest) => Promise<CommandOutput>,
  request: {
    readonly workingDirectory: string
    readonly pullRequestNumber: number
    readonly comment: GithubReviewComment
  },
): Promise<number | null> {
  const commitId = await pullRequestHead(runCommand, request)
  const command = toGithubCommand({
    workingDirectory: request.workingDirectory,
    arguments: [
      'api',
      '--method',
      'POST',
      `repos/{owner}/{repo}/pulls/${request.pullRequestNumber}/comments`,
      '--field',
      `line=${request.comment.line}`,
      '--raw-field',
      `commit_id=${commitId}`,
      '--raw-field',
      `path=${request.comment.path}`,
      '--raw-field',
      'side=RIGHT',
      '--raw-field',
      `body=${request.comment.body}`,
    ],
  })
  const output = await runCommand(command)
  if (output.exitCode !== 0 && OUTSIDE_THE_DIFF.test(output.stderr + output.stdout)) return null
  return CREATED_COMMENT_SCHEMA.parse(JSON.parse(requireSuccess(output, command))).id
}

/**
 * Replies in the thread of a review comment.
 *
 * @riviere-role external-client-service
 */
export async function replyToGithubReviewComment(
  runCommand: (request: CommandRequest) => Promise<CommandOutput>,
  request: {
    readonly workingDirectory: string
    readonly pullRequestNumber: number
    readonly commentId: number
    readonly body: string
  },
): Promise<void> {
  await ghOutput(runCommand, {
    workingDirectory: request.workingDirectory,
    arguments: [
      'api',
      '--method',
      'POST',
      `repos/{owner}/{repo}/pulls/${String(request.pullRequestNumber)}/comments/${String(request.commentId)}/replies`,
      '--raw-field',
      `body=${request.body}`,
    ],
  })
}

async function pullRequestHead(
  runCommand: (request: CommandRequest) => Promise<CommandOutput>,
  request: { readonly workingDirectory: string; readonly pullRequestNumber: number },
): Promise<string> {
  const head = await ghOutput(runCommand, {
    workingDirectory: request.workingDirectory,
    arguments: ['pr', 'view', String(request.pullRequestNumber), '--json', 'headRefOid'],
  })
  return PULL_REQUEST_HEAD_SCHEMA.parse(JSON.parse(head)).headRefOid
}
