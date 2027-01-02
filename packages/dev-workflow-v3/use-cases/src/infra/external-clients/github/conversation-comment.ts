import { z } from 'zod'
import type { CommandOutput, CommandRequest } from '../process/run-command'
import { ghOutput } from './github'

const CREATED_COMMENT_SCHEMA = z.object({
  id: z.number().int().positive(),
  created_at: z.string().trim().min(1),
  html_url: z.string().url(),
})

/** @riviere-role external-client-model */
export interface GithubConversationComment {
  readonly commentId: number
  readonly createdAt: string
  readonly url: string
}

/**
 * Comments in the conversation of an issue or a pull request. GitHub numbers them together.
 *
 * @riviere-role external-client-service
 */
export async function createGithubConversationComment(
  runCommand: (request: CommandRequest) => Promise<CommandOutput>,
  request: { readonly workingDirectory: string; readonly number: number; readonly body: string },
): Promise<GithubConversationComment> {
  const output = await ghOutput(runCommand, {
    workingDirectory: request.workingDirectory,
    arguments: [
      'api',
      '--method',
      'POST',
      `repos/{owner}/{repo}/issues/${String(request.number)}/comments`,
      '--raw-field',
      `body=${request.body}`,
    ],
  })
  const created = CREATED_COMMENT_SCHEMA.parse(JSON.parse(output))
  return { commentId: created.id, createdAt: created.created_at, url: created.html_url }
}
